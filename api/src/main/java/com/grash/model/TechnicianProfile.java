package com.grash.model;

import com.grash.model.abstracts.CompanyAudit;
import com.grash.model.enums.TechnicianAvailability;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.util.Date;

@Entity
@Data
@EqualsAndHashCode(callSuper = true, exclude = {"user"})
@ToString(callSuper = true, exclude = {"user"})
public class TechnicianProfile extends CompanyAudit {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    private User user;

    @Column(name = "is_marketplace_verified", nullable = false)
    private boolean marketplaceVerified = false;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TechnicianAvailability availabilityStatus = TechnicianAvailability.ONLINE;

    private Double currentLat;

    private Double currentLng;

    private Date lastLocationUpdatedAt;

    @Column(nullable = false)
    private double serviceRadiusKm = 25.0;

    @Column(nullable = false)
    private double hourlyRate = 0.0;

    @Column(columnDefinition = "TEXT")
    private String specialtiesJson;

    @Column(nullable = false)
    private double averageRating = 5.0;

    @Column(nullable = false)
    private int completedJobsCount = 0;

    @Column(length = 2000)
    private String bio;
}
