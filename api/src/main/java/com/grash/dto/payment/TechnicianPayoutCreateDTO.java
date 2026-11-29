package com.grash.dto.payment;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TechnicianPayoutCreateDTO {
    @NotNull(message = "Technician profile ID is required")
    private Long technicianProfileId;
    private String referenceNumber;
    private List<Long> transactionIds;
}
