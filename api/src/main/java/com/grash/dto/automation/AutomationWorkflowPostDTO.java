package com.grash.dto.automation;

import com.grash.model.enums.AutomationTriggerEvent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class AutomationWorkflowPostDTO {
    @NotBlank
    private String name;

    private String description;

    @NotNull
    private AutomationTriggerEvent triggerEvent;

    private List<AutomationConditionDTO> conditions = new ArrayList<>();

    private List<AutomationActionDTO> actions = new ArrayList<>();

    private boolean active = true;
}
