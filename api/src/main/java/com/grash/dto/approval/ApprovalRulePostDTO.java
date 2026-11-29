package com.grash.dto.approval;

import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.Priority;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class ApprovalRulePostDTO {
    @NotBlank
    private String name;

    @NotNull
    private ApprovalEntityType entityType;

    @Min(0)
    private double minAmountThreshold = 0;

    private Priority priorityFilter;

    @Min(1)
    private int requiredLevels = 1;

    private boolean active = true;

    private List<ApprovalStepDTO> steps = new ArrayList<>();
}
