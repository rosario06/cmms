package com.grash.dto.automation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AutomationConditionDTO {
    private String field;
    private String operator; // EQUALS, NOT_EQUALS, CONTAINS, IN
    private String value;
}
