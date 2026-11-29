package com.grash.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.grash.dto.automation.*;
import com.grash.exception.CustomException;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AutomationEngineService {

    private static final int MAX_RECURSION_DEPTH = 2;
    private static final ThreadLocal<Integer> EXECUTION_DEPTH = ThreadLocal.withInitial(() -> 0);

    private final AutomationWorkflowRepository workflowRepository;
    private final AutomationExecutionLogRepository executionLogRepository;
    private final WorkOrderRepository workOrderRepository;
    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final WorkOrderCategoryRepository workOrderCategoryRepository;
    private final NotificationService notificationService;
    private final CustomSequenceService customSequenceService;
    private final ObjectMapper objectMapper;

    private WorkOrderService workOrderService;

    @Autowired(required = false)
    @Lazy
    public void setWorkOrderService(WorkOrderService workOrderService) {
        this.workOrderService = workOrderService;
    }

    // ---------------------------------------------------------------- CRUD

    public List<AutomationWorkflowShowDTO> getAll(User user) {
        checkSettingsRead(user);
        return workflowRepository.findByCompany_IdOrderByIdDesc(user.getCompany().getId())
                .stream()
                .map(this::toShowDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public AutomationWorkflowShowDTO create(AutomationWorkflowPostDTO dto, User user) {
        checkSettingsWrite(user);
        AutomationWorkflow workflow = new AutomationWorkflow();
        workflow.setCompany(user.getCompany());
        applyDto(workflow, dto);
        return toShowDto(workflowRepository.save(workflow));
    }

    @Transactional
    public AutomationWorkflowShowDTO update(Long id, AutomationWorkflowPostDTO dto, User user) {
        checkSettingsWrite(user);
        AutomationWorkflow workflow = workflowRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Automation workflow not found", HttpStatus.NOT_FOUND));
        applyDto(workflow, dto);
        return toShowDto(workflowRepository.save(workflow));
    }

    @Transactional
    public AutomationWorkflowShowDTO toggle(Long id, boolean active, User user) {
        checkSettingsWrite(user);
        AutomationWorkflow workflow = workflowRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Automation workflow not found", HttpStatus.NOT_FOUND));
        workflow.setActive(active);
        return toShowDto(workflowRepository.save(workflow));
    }

    @Transactional
    public void delete(Long id, User user) {
        checkSettingsWrite(user);
        AutomationWorkflow workflow = workflowRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Automation workflow not found", HttpStatus.NOT_FOUND));
        workflowRepository.delete(workflow);
    }

    public Page<AutomationExecutionLogShowDTO> getLogs(User user, Long workflowId, int page, int size) {
        checkSettingsRead(user);
        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        Page<AutomationExecutionLog> logs = workflowId == null
                ? executionLogRepository.findByCompany_IdOrderByExecutedAtDesc(user.getCompany().getId(), pageable)
                : executionLogRepository.findByCompany_IdAndWorkflow_IdOrderByExecutedAtDesc(user.getCompany().getId(), workflowId, pageable);
        return logs.map(this::toLogDto);
    }

    // ---------------------------------------------------------------- execution engine

    public void trigger(AutomationTriggerEvent event, Company company, Long triggerEntityId, Map<String, String> context) {
        if (company == null || company.getId() == null) return;
        int depth = EXECUTION_DEPTH.get();
        if (depth >= MAX_RECURSION_DEPTH) {
            log.debug("Skipping automation trigger {} at depth {}", event, depth);
            return;
        }
        List<AutomationWorkflow> workflows = workflowRepository
                .findByCompany_IdAndTriggerEventAndActiveTrue(company.getId(), event);
        if (workflows.isEmpty()) return;

        EXECUTION_DEPTH.set(depth + 1);
        try {
            Map<String, String> safeContext = context == null ? Collections.emptyMap() : context;
            for (AutomationWorkflow workflow : workflows) {
                executeSingleWorkflow(workflow, company, triggerEntityId, safeContext);
            }
        } finally {
            if (depth == 0) {
                EXECUTION_DEPTH.remove();
            } else {
                EXECUTION_DEPTH.set(depth);
            }
        }
    }

    private void executeSingleWorkflow(AutomationWorkflow workflow, Company company, Long triggerEntityId, Map<String, String> context) {
        List<AutomationConditionDTO> conditions = parseConditions(workflow.getConditionsJson());
        if (!matchesConditions(conditions, context)) {
            return;
        }

        List<AutomationActionDTO> actions = parseActions(workflow.getActionsJson());
        List<String> summaries = new ArrayList<>();
        AutomationExecutionStatus status = AutomationExecutionStatus.SUCCESS;
        String errorMessage = null;

        try {
            Long targetWorkOrderId = resolveWorkOrderId(workflow.getTriggerEvent(), triggerEntityId, context);
            for (AutomationActionDTO action : actions) {
                String summary = executeAction(action, company, targetWorkOrderId, triggerEntityId, context);
                if (summary != null && !summary.isBlank()) {
                    summaries.add(summary);
                }
            }
        } catch (Exception e) {
            status = AutomationExecutionStatus.FAILED;
            errorMessage = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
            log.warn("Automation workflow {} failed on entity {}: {}", workflow.getId(), triggerEntityId, errorMessage);
        }

        AutomationExecutionLog logEntry = new AutomationExecutionLog();
        logEntry.setCompany(company);
        logEntry.setWorkflow(workflow);
        logEntry.setTriggerEntityId(triggerEntityId);
        logEntry.setStatus(status);
        logEntry.setExecutedActionsSummary(truncate(String.join(" -> ", summaries), 1950));
        logEntry.setErrorMessage(truncate(errorMessage, 1950));
        logEntry.setExecutedAt(new Date());
        executionLogRepository.save(logEntry);
    }

    boolean matchesConditions(List<AutomationConditionDTO> conditions, Map<String, String> context) {
        if (conditions == null || conditions.isEmpty()) return true;
        for (AutomationConditionDTO condition : conditions) {
            if (condition.getField() == null || condition.getField().isBlank()) continue;
            String actual = context.getOrDefault(condition.getField(), "");
            String expected = condition.getValue() == null ? "" : condition.getValue();
            String op = condition.getOperator() == null ? "EQUALS" : condition.getOperator().toUpperCase(Locale.ROOT);
            boolean matched = switch (op) {
                case "EQUALS" -> actual.equalsIgnoreCase(expected.trim());
                case "NOT_EQUALS" -> !actual.equalsIgnoreCase(expected.trim());
                case "CONTAINS" -> actual.toLowerCase(Locale.ROOT).contains(expected.trim().toLowerCase(Locale.ROOT));
                case "IN" -> Arrays.stream(expected.split(","))
                        .map(String::trim)
                        .anyMatch(v -> v.equalsIgnoreCase(actual));
                default -> actual.equalsIgnoreCase(expected.trim());
            };
            if (!matched) return false;
        }
        return true;
    }

    private String executeAction(AutomationActionDTO action,
                                 Company company,
                                 Long targetWorkOrderId,
                                 Long triggerEntityId,
                                 Map<String, String> context) {
        if (action == null || action.getType() == null) return null;
        Map<String, Object> params = action.getParams() == null ? Collections.emptyMap() : action.getParams();
        String type = action.getType().toUpperCase(Locale.ROOT);

        return switch (type) {
            case "CREATE_WORK_ORDER" -> executeCreateWorkOrder(params, company, targetWorkOrderId, context);
            case "ASSIGN_USER" -> executeAssignUser(params, company, targetWorkOrderId);
            case "ASSIGN_TEAM" -> executeAssignTeam(params, company, targetWorkOrderId);
            case "CHANGE_PRIORITY" -> executeChangePriority(params, company, targetWorkOrderId);
            case "SEND_NOTIFICATION" -> executeSendNotification(params, company, targetWorkOrderId, triggerEntityId, context);
            default -> throw new IllegalArgumentException("Unsupported automation action: " + type);
        };
    }

    private String executeCreateWorkOrder(Map<String, Object> params,
                                          Company company,
                                          Long sourceWorkOrderId,
                                          Map<String, String> context) {
        WorkOrder sourceWo = sourceWorkOrderId == null ? null : workOrderRepository.findById(sourceWorkOrderId).orElse(null);

        WorkOrder corrective = new WorkOrder();
        corrective.setCompany(company);
        String defaultTitle = "Corrective: " + context.getOrDefault("taskLabel",
                sourceWo != null ? sourceWo.getTitle() : "Automated Work Order");
        String title = asString(params.get("title"), defaultTitle);
        corrective.setTitle(title);
        corrective.setDescription(asString(params.get("description"),
                "Generated automatically by automation rule."
                        + (sourceWo != null ? " Source WO: " + sourceWo.getCustomId() : "")));
        corrective.setPriority(parsePriority(asString(params.get("priority"), "HIGH")));
        corrective.setStatus(Status.OPEN);

        if (sourceWo != null) {
            corrective.setAsset(sourceWo.getAsset());
            corrective.setLocation(sourceWo.getLocation());
            corrective.setCustomers(sourceWo.getCustomers() == null ? new ArrayList<>() : new ArrayList<>(sourceWo.getCustomers()));
        }

        Long categoryId = asLong(params.get("categoryId"));
        if (categoryId != null) {
            workOrderCategoryRepository.findById(categoryId).ifPresent(corrective::setCategory);
        }
        Long assignedUserId = asLong(params.get("assignedUserId"));
        if (assignedUserId != null) {
            userRepository.findById(assignedUserId)
                    .filter(u -> u.getCompany() != null && company.getId().equals(u.getCompany().getId()))
                    .ifPresent(u -> {
                        corrective.setPrimaryUser(u);
                        corrective.setAssignedTo(new ArrayList<>(Collections.singletonList(u)));
                    });
        }
        Long teamId = asLong(params.get("teamId"));
        if (teamId != null) {
            teamRepository.findById(teamId)
                    .filter(t -> t.getCompany() != null && company.getId().equals(t.getCompany().getId()))
                    .ifPresent(corrective::setTeam);
        }

        WorkOrder created;
        if (workOrderService != null) {
            created = workOrderService.create(corrective, company);
        } else {
            Long seq = customSequenceService.getNextWorkOrderSequence(company);
            corrective.setCustomId("WO" + String.format("%06d", seq));
            created = workOrderRepository.save(corrective);
        }
        return "Created WO " + created.getCustomId() + " (" + created.getTitle() + ")";
    }

    private String executeAssignUser(Map<String, Object> params, Company company, Long targetWorkOrderId) {
        if (targetWorkOrderId == null) return "Skipped ASSIGN_USER (no target work order)";
        Long userId = asLong(params.get("userId"));
        if (userId == null) throw new IllegalArgumentException("ASSIGN_USER requires userId");
        WorkOrder wo = workOrderRepository.findByIdAndCompany_Id(targetWorkOrderId, company.getId())
                .orElseThrow(() -> new IllegalStateException("Work order not found: " + targetWorkOrderId));
        User assignee = userRepository.findById(userId)
                .filter(u -> u.getCompany() != null && company.getId().equals(u.getCompany().getId()))
                .orElseThrow(() -> new IllegalStateException("User not found: " + userId));
        wo.setPrimaryUser(assignee);
        if (wo.getAssignedTo() == null) wo.setAssignedTo(new ArrayList<>());
        if (wo.getAssignedTo().stream().noneMatch(u -> u.getId().equals(assignee.getId()))) {
            wo.getAssignedTo().add(assignee);
        }
        workOrderRepository.save(wo);
        return "Assigned user " + assignee.getFullName() + " to WO " + wo.getCustomId();
    }

    private String executeAssignTeam(Map<String, Object> params, Company company, Long targetWorkOrderId) {
        if (targetWorkOrderId == null) return "Skipped ASSIGN_TEAM (no target work order)";
        Long teamId = asLong(params.get("teamId"));
        if (teamId == null) throw new IllegalArgumentException("ASSIGN_TEAM requires teamId");
        WorkOrder wo = workOrderRepository.findByIdAndCompany_Id(targetWorkOrderId, company.getId())
                .orElseThrow(() -> new IllegalStateException("Work order not found: " + targetWorkOrderId));
        Team team = teamRepository.findById(teamId)
                .filter(t -> t.getCompany() != null && company.getId().equals(t.getCompany().getId()))
                .orElseThrow(() -> new IllegalStateException("Team not found: " + teamId));
        wo.setTeam(team);
        workOrderRepository.save(wo);
        return "Assigned team " + team.getName() + " to WO " + wo.getCustomId();
    }

    private String executeChangePriority(Map<String, Object> params, Company company, Long targetWorkOrderId) {
        if (targetWorkOrderId == null) return "Skipped CHANGE_PRIORITY (no target work order)";
        Priority priority = parsePriority(asString(params.get("priority"), "HIGH"));
        WorkOrder wo = workOrderRepository.findByIdAndCompany_Id(targetWorkOrderId, company.getId())
                .orElseThrow(() -> new IllegalStateException("Work order not found: " + targetWorkOrderId));
        wo.setPriority(priority);
        workOrderRepository.save(wo);
        return "Changed priority of WO " + wo.getCustomId() + " to " + priority.name();
    }

    private String executeSendNotification(Map<String, Object> params,
                                           Company company,
                                           Long targetWorkOrderId,
                                           Long triggerEntityId,
                                           Map<String, String> context) {
        String title = asString(params.get("title"), "Automation Alert");
        String message = asString(params.get("message"),
                "Triggered by automation on entity #" + (triggerEntityId == null ? "" : triggerEntityId));

        List<User> recipients = new ArrayList<>();
        Long targetUserId = asLong(params.get("userId"));
        if (targetUserId != null) {
            userRepository.findById(targetUserId)
                    .filter(u -> u.getCompany() != null && company.getId().equals(u.getCompany().getId()))
                    .ifPresent(recipients::add);
        } else if (targetWorkOrderId != null) {
            workOrderRepository.findById(targetWorkOrderId).ifPresent(wo -> {
                if (wo.getPrimaryUser() != null) recipients.add(wo.getPrimaryUser());
            });
        }
        if (recipients.isEmpty()) {
            recipients.addAll(userRepository.findByCompany_Id(company.getId()).stream()
                    .filter(u -> u.isEnabled() && u.getRole() != null
                            && (u.getRole().getCode() == RoleCode.ADMIN || u.getRole().getCode() == RoleCode.LIMITED_ADMIN))
                    .collect(Collectors.toList()));
        }
        if (!recipients.isEmpty()) {
            Long resourceId = targetWorkOrderId != null ? targetWorkOrderId : triggerEntityId;
            List<Notification> notifications = recipients.stream()
                    .map(u -> new Notification(message, u, NotificationType.INFO, resourceId))
                    .collect(Collectors.toList());
            notificationService.createMultiple(notifications, true, title);
        }
        return "Notified " + recipients.size() + " user(s): " + title;
    }

    private Long resolveWorkOrderId(AutomationTriggerEvent event, Long triggerEntityId, Map<String, String> context) {
        String woIdStr = context.get("workOrderId");
        if (woIdStr != null && !woIdStr.isBlank()) {
            try {
                return Long.parseLong(woIdStr);
            } catch (NumberFormatException ignored) {
            }
        }
        if (event == AutomationTriggerEvent.WORK_ORDER_CREATED
                || event == AutomationTriggerEvent.WORK_ORDER_COMPLETED
                || event == AutomationTriggerEvent.SLA_AT_RISK) {
            return triggerEntityId;
        }
        return null;
    }

    // ---------------------------------------------------------------- serialization & helpers

    private void applyDto(AutomationWorkflow workflow, AutomationWorkflowPostDTO dto) {
        workflow.setName(dto.getName().trim());
        workflow.setDescription(dto.getDescription());
        workflow.setTriggerEvent(dto.getTriggerEvent());
        workflow.setActive(dto.isActive());
        try {
            workflow.setConditionsJson(objectMapper.writeValueAsString(
                    dto.getConditions() == null ? Collections.emptyList() : dto.getConditions()));
            workflow.setActionsJson(objectMapper.writeValueAsString(
                    dto.getActions() == null ? Collections.emptyList() : dto.getActions()));
        } catch (Exception e) {
            throw new CustomException("Invalid automation definition", HttpStatus.BAD_REQUEST);
        }
    }

    private List<AutomationConditionDTO> parseConditions(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private List<AutomationActionDTO> parseActions(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    AutomationWorkflowShowDTO toShowDto(AutomationWorkflow wf) {
        return AutomationWorkflowShowDTO.builder()
                .id(wf.getId())
                .name(wf.getName())
                .description(wf.getDescription())
                .triggerEvent(wf.getTriggerEvent())
                .conditions(parseConditions(wf.getConditionsJson()))
                .actions(parseActions(wf.getActionsJson()))
                .active(wf.isActive())
                .createdAt(wf.getCreatedAt())
                .updatedAt(wf.getUpdatedAt())
                .build();
    }

    AutomationExecutionLogShowDTO toLogDto(AutomationExecutionLog logEntry) {
        return AutomationExecutionLogShowDTO.builder()
                .id(logEntry.getId())
                .workflowId(logEntry.getWorkflow() == null ? null : logEntry.getWorkflow().getId())
                .workflowName(logEntry.getWorkflow() == null ? null : logEntry.getWorkflow().getName())
                .triggerEvent(logEntry.getWorkflow() == null ? null : logEntry.getWorkflow().getTriggerEvent())
                .triggerEntityId(logEntry.getTriggerEntityId())
                .status(logEntry.getStatus())
                .executedActionsSummary(logEntry.getExecutedActionsSummary())
                .errorMessage(logEntry.getErrorMessage())
                .executedAt(logEntry.getExecutedAt())
                .build();
    }

    private void checkSettingsRead(User user) {
        if (user == null || user.getRole() == null || user.getRole().getViewPermissions() == null
                || !user.getRole().getViewPermissions().contains(PermissionEntity.SETTINGS)) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
    }

    private void checkSettingsWrite(User user) {
        if (user == null || user.getRole() == null || user.getRole().getCreatePermissions() == null
                || !user.getRole().getCreatePermissions().contains(PermissionEntity.SETTINGS)) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
    }

    private static String asString(Object val, String fallback) {
        if (val == null) return fallback;
        String s = String.valueOf(val).trim();
        return s.isEmpty() ? fallback : s;
    }

    private static Long asLong(Object val) {
        if (val == null) return null;
        if (val instanceof Number n) return n.longValue();
        try {
            String s = String.valueOf(val).trim();
            return s.isEmpty() ? null : Long.parseLong(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Priority parsePriority(String value) {
        if (value == null) return Priority.NONE;
        try {
            return Priority.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return Priority.getPriorityFromString(value);
        }
    }

    private static String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
