package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.AutomationTriggerEvent;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Data
@EqualsAndHashCode(callSuper = true)
public class AutomationWorkflow extends CompanyAudit {

    @NotNull
    @Column(nullable = false)
    private String name;

    @Column(length = 1000)
    private String description;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private AutomationTriggerEvent triggerEvent;

    @Column(columnDefinition = "TEXT")
    private String conditionsJson;

    @Column(columnDefinition = "TEXT")
    private String actionsJson;

    private boolean active = true;
}
