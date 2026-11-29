package com.grash.dto.portal;

import com.grash.model.enums.Priority;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Data
public class PortalRequestCreateDTO {
    @NotBlank
    private String title;

    private String description;

    private Priority priority = Priority.NONE;

    private Long assetId;

    private Long locationId;

    private Date dueDate;

    private Double estimatedAmount;

    private Long imageId;

    private List<Long> fileIds = new ArrayList<>();
}
