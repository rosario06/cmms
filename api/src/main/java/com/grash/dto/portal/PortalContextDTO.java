package com.grash.dto.portal;

import com.grash.dto.AssetMiniDTO;
import com.grash.dto.LocationMiniDTO;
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
public class PortalContextDTO {
    private Long customerId;
    private String customerName;
    private String customerEmail;
    private String customerPhone;
    private List<LocationMiniDTO> locations = new ArrayList<>();
    private List<AssetMiniDTO> assets = new ArrayList<>();
}
