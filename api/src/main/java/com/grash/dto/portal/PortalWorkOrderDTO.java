package com.grash.dto.portal;

import com.grash.dto.FileShowDTO;
import com.grash.model.enums.Priority;
import com.grash.model.enums.SlaStatus;
import com.grash.model.enums.Status;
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
public class PortalWorkOrderDTO {
    private Long id;
    private String customId;
    private String title;
    private String description;
    private Status status;
    private Priority priority;
    private String assetName;
    private String locationName;
    private List<String> assignedTechnicians = new ArrayList<>();
    private String teamName;
    private Date estimatedStartDate;
    private Date dueDate;
    private Date completedOn;
    private String feedback;
    private SlaStatus slaStatus;
    private Date slaResolutionDueAt;
    private List<PortalWorkOrderCommentDTO> comments = new ArrayList<>();
    private List<FileShowDTO> completionFiles = new ArrayList<>();
    private String trackingToken;
    private com.grash.model.enums.WorkOrderTrackingStatus trackingStatus;
    private Double latitude;
    private Double longitude;
    private String address;
    private Double billableAmount;
    private String currency;
    private boolean paid;
    private Date createdAt;
}
