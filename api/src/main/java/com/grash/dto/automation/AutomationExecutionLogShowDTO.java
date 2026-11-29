package com.grash.dto.automation;

import com.grash.model.enums.AutomationExecutionStatus;
import com.grash.model.enums.AutomationTriggerEvent;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AutomationExecutionLogShowDTO {
    private Long id;
    private Long workflowId;
    private String workflowName;
    private AutomationTriggerEvent triggerEvent;
    private Long triggerEntityId;
    private AutomationExecutionStatus status;
    private String executedActionsSummary;
    private String errorMessage;
    private Date executedAt;
}
