package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.Date;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"workOrder", "technician"})
@ToString(callSuper = true, exclude = {"workOrder", "technician"})
public class TechnicianLocationPing extends CompanyAudit {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    private WorkOrder workOrder;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    private User technician;

    @NotNull
    @Column(nullable = false)
    private Double latitude;

    @NotNull
    @Column(nullable = false)
    private Double longitude;

    private Double speedKmh;

    private Double heading;

    private Integer estimatedArrivalMinutes;

    @NotNull
    @Column(nullable = false)
    private Date recordedAt = new Date();
}
