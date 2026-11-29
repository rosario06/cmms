package com.grash.dto.publicqr;

import com.grash.model.enums.Priority;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PublicQrRequestCreateDTO {
    @NotBlank(message = "QR code is required")
    private String qrCode;

    @NotBlank(message = "Title is required")
    private String title;

    private String description;

    @Builder.Default
    private Priority priority = Priority.MEDIUM;

    private String reporterName;

    private String reporterEmail;

    private String reporterPhone;

    @Builder.Default
    private List<Long> fileIds = new ArrayList<>();
}
