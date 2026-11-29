package com.grash.controller;

import com.grash.dto.tracking.PublicTrackingDTO;
import com.grash.dto.tracking.TrackingPingRequestDTO;
import com.grash.model.User;
import com.grash.model.enums.WorkOrderTrackingStatus;
import com.grash.security.CurrentUser;
import com.grash.service.TrackingService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@Tag(name = "GPS Tracking", description = "Real-time technician GPS pings and live ETA tracking")
@RequiredArgsConstructor
public class TrackingController {

    private final TrackingService trackingService;

    @PostMapping("/tracking/ping")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PublicTrackingDTO ping(@Valid @RequestBody TrackingPingRequestDTO dto,
                                  @Parameter(hidden = true) @CurrentUser User user) {
        return trackingService.recordPing(dto, user);
    }

    @PostMapping("/tracking/work-orders/{id}/start-route")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PublicTrackingDTO startRoute(@PathVariable("id") Long workOrderId,
                                        @RequestParam(value = "lat", required = false) Double lat,
                                        @RequestParam(value = "lng", required = false) Double lng,
                                        @Parameter(hidden = true) @CurrentUser User user) {
        return trackingService.startRoute(workOrderId, lat, lng, user);
    }

    @PostMapping("/tracking/work-orders/{id}/status")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public PublicTrackingDTO updateTrackingStatus(@PathVariable("id") Long workOrderId,
                                                  @RequestParam("status") WorkOrderTrackingStatus status,
                                                  @Parameter(hidden = true) @CurrentUser User user) {
        return trackingService.updateStatus(workOrderId, status, user);
    }

    @GetMapping("/public/tracking/{trackingToken}")
    public PublicTrackingDTO getPublicTracking(@PathVariable("trackingToken") String trackingToken) {
        return trackingService.getPublicTracking(trackingToken);
    }
}
