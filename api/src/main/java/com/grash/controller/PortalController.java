package com.grash.controller;

import com.grash.dto.AssetMiniDTO;
import com.grash.dto.FileShowDTO;
import com.grash.dto.LocationMiniDTO;
import com.grash.dto.approval.ApprovalRequestShowDTO;
import com.grash.dto.approval.ApprovalRespondDTO;
import com.grash.dto.portal.PortalContextDTO;
import com.grash.dto.portal.PortalRequestCreateDTO;
import com.grash.dto.portal.PortalRequestDTO;
import com.grash.dto.portal.PortalWorkOrderDTO;
import com.grash.model.User;
import com.grash.security.CurrentUser;
import com.grash.service.PortalService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/portal")
@Tag(name = "Customer Portal", description = "Self-service portal endpoints scoped to external customer profiles")
@RequiredArgsConstructor
public class PortalController {

    private final PortalService portalService;

    @GetMapping("/me")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PortalContextDTO getContext(@RequestParam(value = "customerId", required = false) Long customerId,
                                       @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getContext(user, customerId);
    }

    @GetMapping("/locations")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<LocationMiniDTO> getLocations(@RequestParam(value = "customerId", required = false) Long customerId,
                                              @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getLocations(user, customerId);
    }

    @GetMapping("/assets")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<AssetMiniDTO> getAssets(@RequestParam(value = "customerId", required = false) Long customerId,
                                        @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getAssets(user, customerId);
    }

    @GetMapping("/requests")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<PortalRequestDTO> getRequests(@RequestParam(value = "customerId", required = false) Long customerId,
                                              @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getRequests(user, customerId);
    }

    @PostMapping("/requests")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PortalRequestDTO createRequest(@Valid @RequestBody PortalRequestCreateDTO dto,
                                          @RequestParam(value = "customerId", required = false) Long customerId,
                                          @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.createRequest(dto, user, customerId);
    }

    @PostMapping("/files")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<FileShowDTO> uploadFiles(@RequestParam("files") MultipartFile[] files,
                                         @RequestParam(value = "customerId", required = false) Long customerId,
                                         @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.uploadFiles(files, user, customerId);
    }

    @GetMapping("/work-orders")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<PortalWorkOrderDTO> getWorkOrders(@RequestParam(value = "customerId", required = false) Long customerId,
                                                  @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getWorkOrders(user, customerId);
    }

    @GetMapping("/work-orders/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PortalWorkOrderDTO getWorkOrderById(@PathVariable("id") Long id,
                                               @RequestParam(value = "customerId", required = false) Long customerId,
                                               @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getWorkOrderById(id, user, customerId);
    }

    @GetMapping("/approvals")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<ApprovalRequestShowDTO> getApprovals(@RequestParam(value = "customerId", required = false) Long customerId,
                                                     @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.getApprovals(user, customerId);
    }

    @PostMapping("/approvals/{id}/respond")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ApprovalRequestShowDTO respondApproval(@PathVariable("id") Long id,
                                                  @Valid @RequestBody ApprovalRespondDTO dto,
                                                  @RequestParam(value = "customerId", required = false) Long customerId,
                                                  @Parameter(hidden = true) @CurrentUser User user) {
        return portalService.respondApproval(id, dto, user, customerId);
    }
}
