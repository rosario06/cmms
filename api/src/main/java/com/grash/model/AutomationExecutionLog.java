package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.AutomationExecutionStatus;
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
@EqualsAndHashCode(callSuper = true, exclude = {"workflow"})
@ToString(callSuper = true, exclude = {"workflow"})
public class AutomationExecutionLog extends CompanyAudit {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private AutomationWorkflow workflow;

    private Long triggerEntityId;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AutomationExecutionStatus status;

    @Column(length = 2000)
    private String executedActionsSummary;

    @Column(length = 2000)
    private String errorMessage;

    @NotNull
    @Column(nullable = false)
    private Date executedAt = new Date();
}
