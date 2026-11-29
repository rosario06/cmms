package com.grash.dto.tracking;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Date;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrackingPointDTO {
    private Double latitude;
    private Double longitude;
    private Double speedKmh;
    private Double heading;
    private Integer estimatedArrivalMinutes;
    private Date recordedAt;
}
