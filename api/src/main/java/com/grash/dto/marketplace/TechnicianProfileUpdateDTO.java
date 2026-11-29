package com.grash.dto.marketplace;

import com.grash.model.enums.TechnicianAvailability;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TechnicianProfileUpdateDTO {
    private Boolean marketplaceVerified;
    private TechnicianAvailability availabilityStatus;
    private Double currentLat;
    private Double currentLng;
    private Double serviceRadiusKm;
    private Double hourlyRate;
    private List<String> specialties;
    private String bio;
}
