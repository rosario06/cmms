package com.grash.controller;

import com.grash.dto.SuccessResponse;
import com.grash.dto.approval.*;
import com.grash.model.User;
import com.grash.model.enums.ApprovalStatus;
import com.grash.security.CurrentUser;
import com.grash.service.ApprovalService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/approvals")
@Tag(name = "Approvals", description = "Multilevel approval rules and inbox")
@RequiredArgsConstructor
public class ApprovalController {

    private final ApprovalService approvalService;

    @GetMapping("/rules")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<ApprovalRuleShowDTO> getRules(@Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.getRules(user);
    }

    @PostMapping("/rules")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRuleShowDTO createRule(@Valid @RequestBody ApprovalRulePostDTO dto,
                                          @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.createRule(dto, user);
    }

    @PatchMapping("/rules/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRuleShowDTO updateRule(@PathVariable("id") Long id,
                                          @Valid @RequestBody ApprovalRulePostDTO dto,
                                          @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.updateRule(id, dto, user);
    }

    @PatchMapping("/rules/{id}/toggle")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRuleShowDTO toggleRule(@PathVariable("id") Long id,
                                          @RequestParam("active") boolean active,
                                          @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.toggleRule(id, active, user);
    }

    @DeleteMapping("/rules/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ResponseEntity<SuccessResponse> deleteRule(@PathVariable("id") Long id,
                                                      @Parameter(hidden = true) @CurrentUser User user) {
        approvalService.deleteRule(id, user);
        return ResponseEntity.ok(new SuccessResponse(true, "Deleted successfully"));
    }

    @GetMapping("/requests")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<ApprovalRequestShowDTO> getRequests(@RequestParam(value = "status", required = false) ApprovalStatus status,
                                                    @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.getRequests(user, status);
    }

    @GetMapping("/requests/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRequestShowDTO getRequestById(@PathVariable("id") Long id,
                                                 @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.getRequestById(id, user);
    }

    @PostMapping("/requests/{id}/respond")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRequestShowDTO respond(@PathVariable("id") Long id,
                                          @Valid @RequestBody ApprovalRespondDTO dto,
                                          @Parameter(hidden = true) @CurrentUser User user) {
        return approvalService.respond(id, dto, user);
    }
}
