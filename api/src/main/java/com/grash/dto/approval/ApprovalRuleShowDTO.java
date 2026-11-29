package com.grash.dto.approval;

import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.Priority;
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
public class ApprovalRuleShowDTO {
    private Long id;
    private String name;
    private ApprovalEntityType entityType;
    private double minAmountThreshold;
    private Priority priorityFilter;
    private int requiredLevels;
    private boolean active;
    private List<ApprovalStepDTO> steps = new ArrayList<>();
    private Date createdAt;
}
