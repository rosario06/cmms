package com.grash.dto.tracking;

import com.grash.model.enums.WorkOrderTrackingStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrackingPingRequestDTO {
    @NotNull(message = "Work order ID is required")
    private Long workOrderId;

    @NotNull(message = "Latitude is required")
    private Double latitude;

    @NotNull(message = "Longitude is required")
    private Double longitude;

    private Double speedKmh;
    private Double heading;
    private WorkOrderTrackingStatus trackingStatus;
}
