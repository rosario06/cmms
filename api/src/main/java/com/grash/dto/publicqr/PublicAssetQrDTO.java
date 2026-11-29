package com.grash.dto.publicqr;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PublicAssetQrDTO {
    private Long id;
    private String name;
    private String publicQrCode;
    private String model;
    private String serialNumber;
    private String categoryName;
    private String locationName;
    private String locationHierarchy;
    private String customerName;
    private String companyName;
}
