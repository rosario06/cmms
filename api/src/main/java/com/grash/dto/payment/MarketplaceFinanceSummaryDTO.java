package com.grash.dto.payment;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MarketplaceFinanceSummaryDTO {
    private double grossVolume;
    private double platformCommissionTotal;
    private double pendingPayoutsTotal;
    private double paidOutTotal;
    private long transactionCount;
    private String currency;
    @Builder.Default
    private List<MarketplaceTransactionDTO> transactions = new ArrayList<>();
    @Builder.Default
    private List<TechnicianPendingPayoutDTO> pendingTechnicians = new ArrayList<>();
    @Builder.Default
    private List<TechnicianPayoutDTO> payouts = new ArrayList<>();
}
