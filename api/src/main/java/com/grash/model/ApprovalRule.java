package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.Priority;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@EqualsAndHashCode(callSuper = true, exclude = {"steps"})
@ToString(callSuper = true, exclude = {"steps"})
public class ApprovalRule extends CompanyAudit {

    @NotNull
    @Column(nullable = false)
    private String name;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ApprovalEntityType entityType;

    private double minAmountThreshold = 0;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Priority priorityFilter;

    private int requiredLevels = 1;

    private boolean active = true;

    @OneToMany(mappedBy = "approvalRule", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("levelOrder ASC")
    private List<ApprovalStep> steps = new ArrayList<>();
}
