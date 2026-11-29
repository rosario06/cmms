package com.grash.controller;

import com.grash.dto.SuccessResponse;
import com.grash.dto.automation.AutomationExecutionLogShowDTO;
import com.grash.dto.automation.AutomationWorkflowPostDTO;
import com.grash.dto.automation.AutomationWorkflowShowDTO;
import com.grash.model.User;
import com.grash.security.CurrentUser;
import com.grash.service.AutomationEngineService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/automations")
@Tag(name = "Automations", description = "Visual multi-action automation rules and execution logs")
@RequiredArgsConstructor
public class AutomationController {

    private final AutomationEngineService automationEngineService;

    @GetMapping("")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public List<AutomationWorkflowShowDTO> getAll(@Parameter(hidden = true) @CurrentUser User user) {
        return automationEngineService.getAll(user);
    }

    @PostMapping("")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public AutomationWorkflowShowDTO create(@Valid @RequestBody AutomationWorkflowPostDTO dto,
                                            @Parameter(hidden = true) @CurrentUser User user) {
        return automationEngineService.create(dto, user);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public AutomationWorkflowShowDTO update(@PathVariable("id") Long id,
                                            @Valid @RequestBody AutomationWorkflowPostDTO dto,
                                            @Parameter(hidden = true) @CurrentUser User user) {
        return automationEngineService.update(id, dto, user);
    }

    @PatchMapping("/{id}/toggle")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public AutomationWorkflowShowDTO toggle(@PathVariable("id") Long id,
                                            @RequestParam("active") boolean active,
                                            @Parameter(hidden = true) @CurrentUser User user) {
        return automationEngineService.toggle(id, active, user);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public ResponseEntity<SuccessResponse> delete(@PathVariable("id") Long id,
                                                  @Parameter(hidden = true) @CurrentUser User user) {
        automationEngineService.delete(id, user);
        return ResponseEntity.ok(new SuccessResponse(true, "Deleted successfully"));
    }

    @GetMapping("/logs")
    @PreAuthorize("hasRole('ROLE_CLIENT')")
    public Page<AutomationExecutionLogShowDTO> getLogs(
            @RequestParam(value = "workflowId", required = false) Long workflowId,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size,
            @Parameter(hidden = true) @CurrentUser User user) {
        return automationEngineService.getLogs(user, workflowId, page, size);
    }
}
