package com.grash.dto.automation;

import com.grash.model.enums.AutomationTriggerEvent;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AutomationWorkflowShowDTO {
    private Long id;
    private String name;
    private String description;
    private AutomationTriggerEvent triggerEvent;
    private List<AutomationConditionDTO> conditions = new ArrayList<>();
    private List<AutomationActionDTO> actions = new ArrayList<>();
    private boolean active;
    private Date createdAt;
    private Date updatedAt;
}
