package com.grash.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.RoleCode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"approvalRule", "approverUser"})
@ToString(callSuper = true, exclude = {"approvalRule", "approverUser"})
public class ApprovalStep extends CompanyAudit {

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private ApprovalRule approvalRule;

    private int levelOrder;

    @Enumerated(EnumType.STRING)
    @Column(length = 50)
    private RoleCode approverRole;

    @ManyToOne(fetch = FetchType.LAZY)
    private User approverUser;

    private int slaHours = 24;
}
