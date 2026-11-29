package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.MarketplacePaymentStatus;
import com.grash.model.enums.MarketplacePayoutStatus;
import com.grash.model.enums.PaymentProvider;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.Date;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"workOrder", "customerInvoice", "clientUser", "technicianProfile", "payout"})
@ToString(callSuper = true, exclude = {"workOrder", "customerInvoice", "clientUser", "technicianProfile", "payout"})
public class MarketplaceTransaction extends CompanyAudit {

    @NotNull
    @Column(nullable = false, unique = true, length = 64)
    private String transactionCode;

    @ManyToOne(fetch = FetchType.LAZY)
    private WorkOrder workOrder;

    @ManyToOne(fetch = FetchType.LAZY)
    private CustomerInvoice customerInvoice;

    @ManyToOne(fetch = FetchType.LAZY)
    private User clientUser;

    @ManyToOne(fetch = FetchType.LAZY)
    private TechnicianProfile technicianProfile;

    @ManyToOne(fetch = FetchType.LAZY)
    private TechnicianPayout payout;

    @Column(nullable = false)
    private double grossAmount;

    @Column(nullable = false)
    private double platformCommissionPercent;

    @Column(nullable = false)
    private double platformCommissionAmount;

    @Column(nullable = false)
    private double technicianNetAmount;

    @NotNull
    @Column(nullable = false, length = 10)
    private String currency = "DOP";

    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private PaymentProvider paymentProvider;

    @Column(length = 128)
    private String providerPaymentIntentId;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MarketplacePaymentStatus paymentStatus = MarketplacePaymentStatus.PENDING;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MarketplacePayoutStatus payoutStatus = MarketplacePayoutStatus.HELD;

    private Date paidAt;
}
