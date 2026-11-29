package com.grash.dto.marketplace;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SmartAssignRequestDTO {
    private Long technicianProfileId;
    private Long technicianUserId;
    private Boolean autoSelect;
    private String preferredSpecialty;
}
