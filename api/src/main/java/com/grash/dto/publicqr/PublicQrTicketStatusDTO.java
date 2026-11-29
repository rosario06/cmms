package com.grash.dto.publicqr;

import com.grash.model.enums.ApprovalStatus;
import com.grash.model.enums.Priority;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PublicQrTicketStatusDTO {
    private Long id;
    private String customId;
    private String title;
    private Priority priority;
    private boolean cancelled;
    private ApprovalStatus approvalStatus;
    private Long workOrderId;
    private String workOrderCustomId;
    private String workOrderStatus;
    private String assetName;
    private String locationHierarchy;
    private Date createdAt;
}
