package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.ApprovalStatus;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.ArrayList;
import java.util.List;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"approvalRule", "requestedBy", "customer", "decisions"})
@ToString(callSuper = true, exclude = {"approvalRule", "requestedBy", "customer", "decisions"})
public class ApprovalRequest extends CompanyAudit {

    @ManyToOne(fetch = FetchType.LAZY)
    private ApprovalRule approvalRule;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ApprovalEntityType entityType;

    @NotNull
    @Column(nullable = false)
    private Long entityId;

    private int currentLevel = 1;

    private int totalLevels = 1;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ApprovalStatus status = ApprovalStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    private User requestedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    private Customer customer;

    private Double amount;

    @Column(length = 2000)
    private String notes;

    @Column(length = 2000)
    private String rejectionReason;

    @OneToMany(mappedBy = "approvalRequest", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("levelOrder ASC, decidedAt ASC")
    private List<ApprovalDecision> decisions = new ArrayList<>();
}
