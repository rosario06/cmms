package com.grash.dto.approval;

import com.grash.model.enums.ApprovalStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApprovalDecisionDTO {
    private Long id;
    private int levelOrder;
    private ApprovalStatus decision;
    private Long decidedById;
    private String decidedByName;
    private String comment;
    private Date decidedAt;
}
