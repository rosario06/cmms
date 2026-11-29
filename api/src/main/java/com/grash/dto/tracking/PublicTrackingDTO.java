package com.grash.dto.tracking;

import com.grash.model.enums.Status;
import com.grash.model.enums.WorkOrderTrackingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PublicTrackingDTO {
    private Long workOrderId;
    private String workOrderCustomId;
    private String trackingToken;
    private String title;
    private String description;
    private String address;
    private Double destinationLat;
    private Double destinationLng;
    private Status status;
    private WorkOrderTrackingStatus trackingStatus;
    private int progressStep;
    private String technicianName;
    private String technicianPhone;
    private String technicianImageUrl;
    private Double technicianRating;
    @Builder.Default
    private List<String> technicianSpecialties = new ArrayList<>();
    private Double currentLat;
    private Double currentLng;
    private Double speedKmh;
    private Double heading;
    private Integer estimatedArrivalMinutes;
    private Double distanceRemainingKm;
    private Date lastPingAt;
    @Builder.Default
    private List<TrackingPointDTO> trail = new ArrayList<>();
}
