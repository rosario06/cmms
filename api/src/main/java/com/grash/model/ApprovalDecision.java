package com.grash.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.ApprovalStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.Date;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"approvalRequest", "decidedBy"})
@ToString(callSuper = true, exclude = {"approvalRequest", "decidedBy"})
public class ApprovalDecision extends CompanyAudit {

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private ApprovalRequest approvalRequest;

    private int levelOrder;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ApprovalStatus decision;

    @ManyToOne(fetch = FetchType.LAZY)
    private User decidedBy;

    @Column(length = 2000)
    private String comment;

    @NotNull
    @Column(nullable = false)
    private Date decidedAt = new Date();
}
