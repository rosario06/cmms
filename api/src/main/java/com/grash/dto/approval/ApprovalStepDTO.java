package com.grash.dto.approval;

import com.grash.model.enums.RoleCode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApprovalStepDTO {
    private Long id;
    private int levelOrder;
    private RoleCode approverRole;
    private Long approverUserId;
    private String approverUserName;
    private int slaHours = 24;
}
