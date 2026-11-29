package com.grash.dto;

import com.grash.model.File;
import com.grash.model.Location;
import com.grash.model.enums.Language;
import com.grash.validation.ValidPassword;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@Schema(description = "DTO for patching user information")
public class UserPatchDTO {

    @Schema(description = "First name")
    private String firstName;

    @Schema(description = "Last name")
    private String lastName;

    @Schema(description = "Hourly rate")
    private long rate;

    @Schema(description = "Internal hourly cost (what the work costs the company). Requires edit permission on people")
    private Double internalHourlyCost;

    @Schema(description = "Hourly rate billed to customers. Requires edit permission on people")
    private Double billableHourlyRate;

    @Schema(description = "Phone number")
    private String phone;

    @Schema(description = "Job title")
    private String jobTitle;

    @Schema(description = "User location", implementation = IdDTO.class)
    private Location location;

    @Schema(description = "User profile image", implementation = IdDTO.class)
    private File image;

    @Schema(description = "New password for the user")
    @ValidPassword
    private String newPassword;

    @Schema(description = "User language")
    private Language language;

    @Schema(description = "Work schedule (business hours) of the user; send an object without id to remove it. " +
            "Requires edit permission on people", implementation = IdDTO.class)
    private IdDTO workSchedule;

    @Schema(description = "Corporate customer linked to this user; send an object without id to unlink it. " +
            "Requires edit permission on people", implementation = IdDTO.class)
    private IdDTO customer;
}
