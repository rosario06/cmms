package com.grash.dto.marketplace;

import com.grash.model.enums.TechnicianAvailability;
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
public class TechnicianProfileDTO {
    private Long id;
    private Long userId;
    private String fullName;
    private String email;
    private String phone;
    private String imageUrl;
    private boolean marketplaceVerified;
    private TechnicianAvailability availabilityStatus;
    private Double currentLat;
    private Double currentLng;
    private Date lastLocationUpdatedAt;
    private double serviceRadiusKm;
    private double hourlyRate;
    @Builder.Default
    private List<String> specialties = new ArrayList<>();
    private double averageRating;
    private int completedJobsCount;
    private String bio;
    private Double distanceKm;
    private Integer estimatedArrivalMinutes;
}
