package com.grash.dto.approval;

import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.ApprovalStatus;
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
public class ApprovalRequestShowDTO {
    private Long id;
    private Long approvalRuleId;
    private String approvalRuleName;
    private ApprovalEntityType entityType;
    private Long entityId;
    private String entityTitle;
    private String entityCustomId;
    private int currentLevel;
    private int totalLevels;
    private ApprovalStatus status;
    private Long requestedById;
    private String requestedByName;
    private Long customerId;
    private String customerName;
    private Double amount;
    private String notes;
    private String rejectionReason;
    private List<ApprovalDecisionDTO> decisions = new ArrayList<>();
    private boolean canCurrentUserAct;
    private Date createdAt;
    private Date updatedAt;
}
