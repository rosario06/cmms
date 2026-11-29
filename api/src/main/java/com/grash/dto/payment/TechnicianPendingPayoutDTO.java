package com.grash.dto.payment;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TechnicianPendingPayoutDTO {
    private Long technicianProfileId;
    private String technicianName;
    private String technicianEmail;
    private int readyCount;
    private double pendingAmount;
    private String currency;
}
