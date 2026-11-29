package com.grash.dto.payment;

import com.grash.model.enums.MarketplacePaymentStatus;
import com.grash.model.enums.MarketplacePayoutStatus;
import com.grash.model.enums.PaymentProvider;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MarketplaceTransactionDTO {
    private Long id;
    private String transactionCode;
    private Long workOrderId;
    private String workOrderCustomId;
    private String workOrderTitle;
    private Long customerInvoiceId;
    private String customerInvoiceNumber;
    private Long clientUserId;
    private String clientName;
    private Long technicianProfileId;
    private String technicianName;
    private Long payoutId;
    private double grossAmount;
    private double platformCommissionPercent;
    private double platformCommissionAmount;
    private double technicianNetAmount;
    private String currency;
    private PaymentProvider paymentProvider;
    private String providerPaymentIntentId;
    private MarketplacePaymentStatus paymentStatus;
    private MarketplacePayoutStatus payoutStatus;
    private Date createdAt;
    private Date paidAt;
}
