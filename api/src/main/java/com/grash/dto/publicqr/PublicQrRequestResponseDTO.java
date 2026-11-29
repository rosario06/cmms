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
public class PublicQrRequestResponseDTO {
    private Long id;
    private String customId;
    private String title;
    private Priority priority;
    private ApprovalStatus approvalStatus;
    private String assetName;
    private String publicQrCode;
    private String locationHierarchy;
    private String reporterName;
    private String reporterEmail;
    private String reporterPhone;
    private Date createdAt;
}
