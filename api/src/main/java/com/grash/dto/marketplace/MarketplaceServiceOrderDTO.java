package com.grash.dto.marketplace;

import com.grash.model.enums.Priority;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MarketplaceServiceOrderDTO {
    @NotBlank(message = "Title is required")
    private String title;
    private String description;
    @Builder.Default
    private Priority priority = Priority.MEDIUM;
    private Long technicianProfileId;
    private Long assetId;
    private Long locationId;
    private Double latitude;
    private Double longitude;
    private String address;
    private Double estimatedAmount;
}
