package com.grash.dto.automation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.HashMap;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AutomationActionDTO {
    private String type; // CREATE_WORK_ORDER, ASSIGN_USER, ASSIGN_TEAM, CHANGE_PRIORITY, SEND_NOTIFICATION
    private Map<String, Object> params = new HashMap<>();
}
