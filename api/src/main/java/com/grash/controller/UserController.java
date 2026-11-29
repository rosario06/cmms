package com.grash.controller;

import com.grash.advancedsearch.FilterField;
import com.grash.advancedsearch.SearchCriteria;
import com.grash.dto.*;
import com.grash.exception.CustomException;
import com.grash.service.UserInvitationService;
import com.grash.mapper.UserMapper;
import com.grash.model.User;
import com.grash.model.enums.PermissionEntity;
import com.grash.model.enums.RoleType;
import com.grash.security.CurrentUser;
import com.grash.service.UserService;


import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;

import java.util.Collection;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/users")
@Tag(name = "Users", description = "Operations on users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserMapper userMapper;
    private final UserInvitationService userInvitationService;

    @PostMapping("/search")
    @PreAuthorize("permitAll()")
    public ResponseEntity<Page<UserResponseDTO>> search(@Parameter(description = "Search criteria for filtering " +
                                                                "users") @RequestBody SearchCriteria searchCriteria,
                                                        @Parameter(hidden = true) @CurrentUser User user,
                                                        @RequestParam(defaultValue = "true") @Parameter(description =
                                                                "show only enabled users") boolean enabledOnly) {
        if (user.getRole().getRoleType().equals(RoleType.ROLE_CLIENT)) {
            if (user.getRole().getViewPermissions().contains(PermissionEntity.PEOPLE_AND_TEAMS)) {
                searchCriteria.filterCompany(user);
            } else throw new CustomException("Access Denied", HttpStatus.FORBIDDEN);
        }
        if (enabledOnly) searchCriteria.getFilterFields().add(FilterField.builder()
                .field("enabled").value(true).operation("eq").build());
        return ResponseEntity.ok(userService.findBySearchCriteria(searchCriteria)
                .map(savedUser -> hideFinancialRates(userMapper.toResponseDtoWithShift(savedUser), user)));
    }

    @PostMapping("/invite")
    @PreAuthorize("permitAll()")
    public SuccessResponse invite(@Parameter(description = "User invitation data") @RequestBody UserInvitationDTO invitation,
                                  @Parameter(hidden = true) @CurrentUser User user) {
        return userService.inviteUsers(invitation, user);
    }

    @GetMapping("/invitations/last-week")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public Collection<UserInvitationMiniDTO> getLastWeekInvitations(@Parameter(hidden = true) @CurrentUser User user) {
        if (user.getRole().getViewPermissions().contains(PermissionEntity.PEOPLE_AND_TEAMS)) {
            return userInvitationService.getDistinctByCompanyInLastWeek(user.getCompany().getId());
        } else throw new CustomException("Access Denied", HttpStatus.FORBIDDEN);
    }

    @GetMapping("/mini")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public Collection<UserMiniDTO> getMini(@Parameter(hidden = true) @CurrentUser User user,
                                           @Parameter(description = "Include requesters in the response") @RequestParam(required = false) Boolean withRequesters) {
        return Boolean.TRUE.equals(withRequesters) ?
                userService.findByCompany(user.getCompany().getId()).stream()
                        .filter(User::isEnabled).map(userMapper::toMiniDto).collect(Collectors.toList()) :
                userService.findWorkersByCompany(user.getCompany().getId()).stream()
                        .filter(User::isEnabledInSubscription)
                        .filter(User::isEnabled)
                        .map(userMapper::toMiniDto).collect(Collectors.toList());
    }

    @GetMapping("/mini/disabled")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public Collection<UserMiniDTO> getMiniDisabled(@Parameter(hidden = true) @CurrentUser User user) {
        return userService.findByCompany(user.getCompany().getId()).stream().filter(user1 -> !user1.isEnabledInSubscription()).map(userMapper::toMiniDto).collect(Collectors.toList());
    }


    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public UserResponseDTO patch(@Parameter(description = "User fields to update") @Valid @RequestBody UserPatchDTO userReq,
                                 @Parameter(description = "User ID") @PathVariable("id") Long id,
                                 @Parameter(hidden = true) @CurrentUser User requester) {
        Optional<User> optionalUser = userService.findByIdAndCompany(id, requester.getCompany().getId());

        if (optionalUser.isPresent()) {
            User savedUser = optionalUser.get();
            if (savedUser.canBeEditedBy(requester)) {
                boolean canEditBilling = requester.getRole().getEditOtherPermissions()
                        .contains(PermissionEntity.PEOPLE_AND_TEAMS);
                // only an actual change is refused: clients resend the whole user object (unchanged values) when a
                // user saves their own profile
                boolean costChanged = (userReq.getInternalHourlyCost() != null
                        && Double.compare(userReq.getInternalHourlyCost(), savedUser.getInternalHourlyCost()) != 0)
                        || (userReq.getBillableHourlyRate() != null
                        && Double.compare(userReq.getBillableHourlyRate(), savedUser.getBillableHourlyRate()) != 0);
                if (costChanged && !canEditBilling)
                    throw new CustomException("You don't have permission to edit hourly cost and billable rate",
                            HttpStatus.FORBIDDEN);
                Long savedScheduleId = savedUser.getWorkSchedule() == null ? null : savedUser.getWorkSchedule().getId();
                Long requestedScheduleId = userReq.getWorkSchedule() == null ? null : userReq.getWorkSchedule().getId();
                boolean scheduleChanged = userReq.getWorkSchedule() != null
                        && !java.util.Objects.equals(savedScheduleId, requestedScheduleId);
                if (scheduleChanged && !canEditBilling)
                    throw new CustomException("You don't have permission to assign a work schedule",
                            HttpStatus.FORBIDDEN);
                Long savedCustomerId = savedUser.getCustomer() == null ? null : savedUser.getCustomer().getId();
                Long requestedCustomerId = userReq.getCustomer() == null ? null : userReq.getCustomer().getId();
                boolean customerChanged = userReq.getCustomer() != null
                        && !java.util.Objects.equals(savedCustomerId, requestedCustomerId);
                if (customerChanged && !canEditBilling)
                    throw new CustomException("You don't have permission to assign a customer",
                            HttpStatus.FORBIDDEN);
                return userMapper.toResponseDto(userService.update(id, userReq));
            } else {
                throw new CustomException("You don't have permission", HttpStatus.NOT_ACCEPTABLE);
            }
        } else {
            throw new CustomException("Can't get someone else's user", HttpStatus.NOT_ACCEPTABLE);
        }

    }

    @GetMapping("/{id}")
    @PreAuthorize("permitAll()")
    public UserResponseDTO getById(@PathVariable("id") Long id, @Parameter(hidden = true) @CurrentUser User user) {
        Optional<User> optionalUser = userService.findByIdAndCompany(id, user.getCompany().getId());
        if (optionalUser.isPresent()) {
            User savedUser = optionalUser.get();
            if (savedUser.canBeViewedBy(user)) {
                return hideFinancialRates(userMapper.toResponseDtoWithShift(savedUser), user);
            } else throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        } else throw new CustomException("Not found", HttpStatus.NOT_FOUND);
    }

    @PatchMapping("/{id}/role")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public UserResponseDTO patchRole(@Parameter(description = "User ID") @PathVariable("id") Long id,
                                     @Parameter(description = "Role ID to assign") @RequestParam("role") Long roleId,
                                     @Parameter(hidden = true) @CurrentUser User requester) {
        return userMapper.toResponseDto(userService.patchUserRole(id, roleId, requester));
    }

    @PatchMapping("/{id}/disable")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public UserResponseDTO disable(@PathVariable("id") Long id,
                                   @Parameter(hidden = true) @CurrentUser User requester) {
        return userMapper.toResponseDto(userService.disableUser(id, requester));
    }

    @PatchMapping("/{id}/enable")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public UserResponseDTO enable(@PathVariable("id") Long id,
                                  @Parameter(hidden = true) @CurrentUser User requester) {
        if (!requester.getRole().getEditOtherPermissions().contains(PermissionEntity.PEOPLE_AND_TEAMS))
            throw new CustomException("You don't have permission", HttpStatus.NOT_ACCEPTABLE);
        return userMapper.toResponseDto(userService.enableUser(userService.findByIdAndCompany(id,
                requester.getCompany().getId()).get()));
    }

    @PatchMapping("/soft-delete/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public UserResponseDTO softDelete(@PathVariable("id") Long id,
                                      @Parameter(hidden = true) @CurrentUser User requester) {
        return userMapper.toResponseDto(userService.softDeleteUser(id, requester));
    }

    /**
     * Internal hourly cost and billable rate are financial data: only users with ANALYTICS view (or the user
     * himself) get them, everybody else receives 0.
     */
    private UserResponseDTO hideFinancialRates(UserResponseDTO dto, User requester) {
        if (dto == null) return null;
        boolean canSee = requester.getRole() != null && requester.getRole().getViewPermissions() != null
                && requester.getRole().getViewPermissions().contains(PermissionEntity.ANALYTICS);
        boolean self = dto.getId() != null && requester.getId() != null
                && requester.getId().equals(dto.getId().longValue());
        if (!canSee && !self) {
            dto.setInternalHourlyCost(0);
            dto.setBillableHourlyRate(0);
        }
        return dto;
    }
}
