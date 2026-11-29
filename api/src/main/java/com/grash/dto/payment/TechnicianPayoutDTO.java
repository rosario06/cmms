package com.grash.dto.payment;

import com.grash.model.enums.TechnicianPayoutStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TechnicianPayoutDTO {
    private Long id;
    private String payoutNumber;
    private Long technicianProfileId;
    private String technicianName;
    private String technicianEmail;
    private double totalAmount;
    private String currency;
    private TechnicianPayoutStatus status;
    private String referenceNumber;
    private Date processedAt;
    private Date createdAt;
}
