package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.TechnicianPayoutStatus;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.Date;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"technicianProfile"})
@ToString(callSuper = true, exclude = {"technicianProfile"})
public class TechnicianPayout extends CompanyAudit {

    @NotNull
    @Column(nullable = false, unique = true, length = 64)
    private String payoutNumber;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    private TechnicianProfile technicianProfile;

    @Column(nullable = false)
    private double totalAmount;

    @NotNull
    @Column(nullable = false, length = 10)
    private String currency = "DOP";

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TechnicianPayoutStatus status = TechnicianPayoutStatus.PENDING;

    @Column(length = 128)
    private String referenceNumber;

    private Date processedAt;
}
