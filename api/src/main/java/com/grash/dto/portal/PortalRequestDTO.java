package com.grash.dto.portal;

import com.grash.dto.FileShowDTO;
import com.grash.model.enums.ApprovalStatus;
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
public class PortalRequestDTO {
    private Long id;
    private String customId;
    private String title;
    private String description;
    private Priority priority;
    private String status; // PENDING, APPROVED, CANCELLED
    private ApprovalStatus approvalStatus;
    private Double estimatedAmount;
    private Long assetId;
    private String assetName;
    private Long locationId;
    private String locationName;
    private Long workOrderId;
    private String workOrderCustomId;
    private List<FileShowDTO> files = new ArrayList<>();
    private Date createdAt;
}
