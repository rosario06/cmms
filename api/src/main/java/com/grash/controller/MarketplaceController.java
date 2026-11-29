package com.grash.controller;

import com.grash.dto.marketplace.*;
import com.grash.dto.workOrder.WorkOrderShowDTO;
import com.grash.mapper.WorkOrderMapper;
import com.grash.model.User;
import com.grash.security.CurrentUser;
import com.grash.service.MarketplaceService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Marketplace", description = "Technician Marketplace and Smart Proximity Dispatch")
@RequiredArgsConstructor
public class MarketplaceController {

    private final MarketplaceService marketplaceService;
    private final WorkOrderMapper workOrderMapper;

    @GetMapping("/marketplace/technicians/search")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<TechnicianProfileDTO> searchTechnicians(
            @RequestParam(value = "lat", required = false) Double lat,
            @RequestParam(value = "lng", required = false) Double lng,
            @RequestParam(value = "specialty", required = false) String specialty,
            @RequestParam(value = "sortBy", required = false, defaultValue = "DISTANCE") String sortBy,
            @Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.searchTechnicians(user, lat, lng, specialty, sortBy);
    }

    @GetMapping("/marketplace/profile/me")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public TechnicianProfileDTO getMyProfile(@Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.getOrCreateMyProfile(user);
    }

    @RequestMapping(value = "/marketplace/profile/me", method = {RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.POST})
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public TechnicianProfileDTO updateMyProfile(@Valid @RequestBody TechnicianProfileUpdateDTO dto,
                                                @Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.updateMyProfile(dto, user);
    }

    @GetMapping("/marketplace/profiles")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<TechnicianProfileDTO> getAllProfiles(@Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.getAllCompanyProfiles(user);
    }

    @RequestMapping(value = "/marketplace/profiles/{userId}", method = {RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.POST})
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public TechnicianProfileDTO updateProfileByAdmin(@PathVariable("userId") Long userId,
                                                     @Valid @RequestBody TechnicianProfileUpdateDTO dto,
                                                     @Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.updateProfileByAdmin(userId, dto, user);
    }

    @PostMapping("/marketplace/orders")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public WorkOrderShowDTO createMarketplaceOrder(@Valid @RequestBody MarketplaceServiceOrderDTO dto,
                                                   @Parameter(hidden = true) @CurrentUser User user) {
        return workOrderMapper.toShowDto(marketplaceService.createMarketplaceWorkOrder(dto, user));
    }

    @PostMapping("/work-orders/{id}/smart-assign")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public TechnicianProfileDTO smartAssign(@PathVariable("id") Long workOrderId,
                                            @RequestBody(required = false) SmartAssignRequestDTO dto,
                                            @Parameter(hidden = true) @CurrentUser User user) {
        return marketplaceService.smartAssignWorkOrder(workOrderId, dto, user);
    }
}
