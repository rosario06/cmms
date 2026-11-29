package com.grash.service;

import com.grash.dto.approval.*;
import com.grash.exception.CustomException;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ApprovalService {

    private final ApprovalRuleRepository approvalRuleRepository;
    private final ApprovalRequestRepository approvalRequestRepository;
    private final ApprovalDecisionRepository approvalDecisionRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RequestRepository requestRepository;
    private final WorkOrderRepository workOrderRepository;
    private final InvoiceRepository invoiceRepository;

    private RequestService requestService;
    private AutomationEngineService automationEngineService;

    @Autowired(required = false)
    @Lazy
    public void setRequestService(RequestService requestService) {
        this.requestService = requestService;
    }

    @Autowired(required = false)
    @Lazy
    public void setAutomationEngineService(AutomationEngineService automationEngineService) {
        this.automationEngineService = automationEngineService;
    }

    // ---------------------------------------------------------------- rules CRUD

    public List<ApprovalRuleShowDTO> getRules(User user) {
        checkSettingsRead(user);
        return approvalRuleRepository.findByCompany_IdOrderByIdDesc(user.getCompany().getId())
                .stream()
                .map(this::toRuleShowDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public ApprovalRuleShowDTO createRule(ApprovalRulePostDTO dto, User user) {
        checkSettingsWrite(user);
        ApprovalRule rule = new ApprovalRule();
        rule.setCompany(user.getCompany());
        applyRuleDto(rule, dto, user.getCompany().getId());
        return toRuleShowDto(approvalRuleRepository.save(rule));
    }

    @Transactional
    public ApprovalRuleShowDTO updateRule(Long id, ApprovalRulePostDTO dto, User user) {
        checkSettingsWrite(user);
        ApprovalRule rule = approvalRuleRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Approval rule not found", HttpStatus.NOT_FOUND));
        applyRuleDto(rule, dto, user.getCompany().getId());
        return toRuleShowDto(approvalRuleRepository.save(rule));
    }

    @Transactional
    public ApprovalRuleShowDTO toggleRule(Long id, boolean active, User user) {
        checkSettingsWrite(user);
        ApprovalRule rule = approvalRuleRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Approval rule not found", HttpStatus.NOT_FOUND));
        rule.setActive(active);
        return toRuleShowDto(approvalRuleRepository.save(rule));
    }

    @Transactional
    public void deleteRule(Long id, User user) {
        checkSettingsWrite(user);
        ApprovalRule rule = approvalRuleRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Approval rule not found", HttpStatus.NOT_FOUND));
        approvalRuleRepository.delete(rule);
    }

    private void applyRuleDto(ApprovalRule rule, ApprovalRulePostDTO dto, Long companyId) {
        rule.setName(dto.getName().trim());
        rule.setEntityType(dto.getEntityType());
        rule.setMinAmountThreshold(Math.max(0, dto.getMinAmountThreshold()));
        rule.setPriorityFilter(dto.getPriorityFilter());
        rule.setActive(dto.isActive());

        List<ApprovalStepDTO> incomingSteps = dto.getSteps() == null ? Collections.emptyList() : dto.getSteps();
        int levels = Math.max(1, Math.max(dto.getRequiredLevels(), incomingSteps.size()));
        rule.setRequiredLevels(levels);

        rule.getSteps().clear();
        int idx = 1;
        for (ApprovalStepDTO stepDto : incomingSteps) {
            ApprovalStep step = new ApprovalStep();
            step.setCompany(rule.getCompany());
            step.setApprovalRule(rule);
            step.setLevelOrder(stepDto.getLevelOrder() > 0 ? stepDto.getLevelOrder() : idx);
            step.setApproverRole(stepDto.getApproverRole());
            step.setSlaHours(stepDto.getSlaHours() > 0 ? stepDto.getSlaHours() : 24);
            if (stepDto.getApproverUserId() != null) {
                User approver = userRepository.findById(stepDto.getApproverUserId())
                        .filter(u -> u.getCompany() != null && companyId.equals(u.getCompany().getId()))
                        .orElseThrow(() -> new CustomException("Approver user not found", HttpStatus.NOT_FOUND));
                step.setApproverUser(approver);
            }
            rule.getSteps().add(step);
            idx++;
        }
        // Ensure at least one step exists per level if steps were omitted
        if (rule.getSteps().isEmpty()) {
            for (int level = 1; level <= levels; level++) {
                ApprovalStep step = new ApprovalStep();
                step.setCompany(rule.getCompany());
                step.setApprovalRule(rule);
                step.setLevelOrder(level);
                step.setApproverRole(level == 1 ? RoleCode.LIMITED_ADMIN : RoleCode.ADMIN);
                step.setSlaHours(24);
                rule.getSteps().add(step);
            }
        }
    }

    // ---------------------------------------------------------------- evaluation & blocking

    @Transactional
    public Optional<ApprovalRequest> evaluateAndTrigger(ApprovalEntityType entityType,
                                                        Long entityId,
                                                        double amount,
                                                        Priority priority,
                                                        User requestedBy,
                                                        Customer customer,
                                                        Company company,
                                                        String notes) {
        if (company == null || company.getId() == null || entityId == null) {
            return Optional.empty();
        }
        if (approvalRequestRepository.existsByEntityTypeAndEntityIdAndStatus(entityType, entityId, ApprovalStatus.PENDING)) {
            return approvalRequestRepository.findFirstByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId);
        }

        List<ApprovalRule> rules = approvalRuleRepository.findByCompany_IdAndEntityTypeAndActiveTrue(company.getId(), entityType);
        Optional<ApprovalRule> matchedRule = rules.stream()
                .filter(rule -> matchesRule(rule, amount, priority))
                .max(Comparator.comparingInt(ApprovalRule::getRequiredLevels)
                        .thenComparingDouble(ApprovalRule::getMinAmountThreshold));

        if (matchedRule.isEmpty()) {
            return Optional.empty();
        }

        ApprovalRule rule = matchedRule.get();
        int totalLevels = Math.max(1, Math.max(rule.getRequiredLevels(), rule.getSteps() == null ? 0 : rule.getSteps().size()));

        ApprovalRequest request = new ApprovalRequest();
        request.setCompany(company);
        request.setApprovalRule(rule);
        request.setEntityType(entityType);
        request.setEntityId(entityId);
        request.setCurrentLevel(1);
        request.setTotalLevels(totalLevels);
        request.setStatus(ApprovalStatus.PENDING);
        request.setRequestedBy(requestedBy);
        request.setCustomer(customer);
        request.setAmount(amount);
        request.setNotes(notes);
        ApprovalRequest saved = approvalRequestRepository.save(request);

        notifyApproversForLevel(saved, 1);
        return Optional.of(saved);
    }

    static boolean matchesRule(ApprovalRule rule, double amount, Priority priority) {
        if (rule == null || !rule.isActive()) return false;
        boolean hasAmountRule = rule.getMinAmountThreshold() > 0;
        boolean hasPriorityRule = rule.getPriorityFilter() != null;
        if (!hasAmountRule && !hasPriorityRule) {
            return true;
        }
        boolean amountMatched = hasAmountRule && amount >= rule.getMinAmountThreshold();
        boolean priorityMatched = hasPriorityRule && rule.getPriorityFilter() == priority;
        return amountMatched || priorityMatched;
    }

    public boolean isBlockedByApproval(ApprovalEntityType entityType, Long entityId) {
        Optional<ApprovalRequest> latest = approvalRequestRepository
                .findFirstByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId);
        return latest.isPresent() && latest.get().getStatus() != ApprovalStatus.APPROVED;
    }

    // ---------------------------------------------------------------- inbox & responses

    public List<ApprovalRequestShowDTO> getRequests(User user, ApprovalStatus statusFilter) {
        Long companyId = user.getCompany().getId();
        List<ApprovalRequest> all;
        if (user.getRole() != null && user.getRole().getCode() == RoleCode.CUSTOMER_PORTAL) {
            if (user.getCustomer() == null) return Collections.emptyList();
            all = approvalRequestRepository.findByCompany_IdAndCustomer_IdOrderByCreatedAtDesc(companyId, user.getCustomer().getId());
        } else if (statusFilter != null) {
            all = approvalRequestRepository.findByCompany_IdAndStatusOrderByCreatedAtDesc(companyId, statusFilter);
        } else {
            all = approvalRequestRepository.findByCompany_IdOrderByCreatedAtDesc(companyId);
        }

        boolean isAdmin = isAdminOrSettingsViewer(user);
        return all.stream()
                .filter(req -> statusFilter == null || req.getStatus() == statusFilter)
                .filter(req -> isAdmin || isUserInvolved(req, user))
                .map(req -> toRequestShowDto(req, user))
                .collect(Collectors.toList());
    }

    public ApprovalRequestShowDTO getRequestById(Long id, User user) {
        ApprovalRequest req = approvalRequestRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Approval request not found", HttpStatus.NOT_FOUND));
        if (!isAdminOrSettingsViewer(user) && !isUserInvolved(req, user)) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
        return toRequestShowDto(req, user);
    }

    @Transactional
    public ApprovalRequestShowDTO respond(Long id, ApprovalRespondDTO respondDto, User user) {
        ApprovalRequest approvalRequest = approvalRequestRepository.findByIdAndCompany_Id(id, user.getCompany().getId())
                .orElseThrow(() -> new CustomException("Approval request not found", HttpStatus.NOT_FOUND));

        if (approvalRequest.getStatus() != ApprovalStatus.PENDING) {
            throw new CustomException("Approval request is already " + approvalRequest.getStatus(), HttpStatus.NOT_ACCEPTABLE);
        }
        if (!canUserActOnLevel(approvalRequest, approvalRequest.getCurrentLevel(), user)) {
            throw new CustomException("You are not authorized to approve or reject this level", HttpStatus.FORBIDDEN);
        }
        if (!respondDto.isApproved() && (respondDto.getComment() == null || respondDto.getComment().isBlank())) {
            throw new CustomException("Rejection reason is required", HttpStatus.BAD_REQUEST);
        }

        ApprovalDecision decision = new ApprovalDecision();
        decision.setCompany(approvalRequest.getCompany());
        decision.setApprovalRequest(approvalRequest);
        decision.setLevelOrder(approvalRequest.getCurrentLevel());
        decision.setDecision(respondDto.isApproved() ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED);
        decision.setDecidedBy(user);
        decision.setComment(respondDto.getComment());
        decision.setDecidedAt(new Date());
        approvalDecisionRepository.save(decision);
        approvalRequest.getDecisions().add(decision);

        if (!respondDto.isApproved()) {
            approvalRequest.setStatus(ApprovalStatus.REJECTED);
            approvalRequest.setRejectionReason(respondDto.getComment());
            ApprovalRequest saved = approvalRequestRepository.save(approvalRequest);
            onFinalRejected(saved);
            return toRequestShowDto(saved, user);
        }

        if (approvalRequest.getCurrentLevel() < approvalRequest.getTotalLevels()) {
            approvalRequest.setCurrentLevel(approvalRequest.getCurrentLevel() + 1);
            ApprovalRequest saved = approvalRequestRepository.save(approvalRequest);
            notifyApproversForLevel(saved, saved.getCurrentLevel());
            return toRequestShowDto(saved, user);
        }

        approvalRequest.setStatus(ApprovalStatus.APPROVED);
        ApprovalRequest saved = approvalRequestRepository.save(approvalRequest);
        onFinalApproved(saved, user);
        return toRequestShowDto(saved, user);
    }

    private void onFinalApproved(ApprovalRequest approvalRequest, User approver) {
        switch (approvalRequest.getEntityType()) {
            case REQUEST -> requestRepository.findById(approvalRequest.getEntityId()).ifPresent(req -> {
                req.setApprovalStatus(ApprovalStatus.APPROVED);
                requestRepository.save(req);
                if (req.getWorkOrder() == null && requestService != null) {
                    requestService.createWorkOrderFromRequest(req, approver);
                }
                if (automationEngineService != null) {
                    automationEngineService.trigger(AutomationTriggerEvent.REQUEST_APPROVED,
                            req.getCompany(), req.getId(), Map.of(
                                    "priority", req.getPriority() == null ? "" : req.getPriority().name(),
                                    "title", req.getTitle() == null ? "" : req.getTitle(),
                                    "locationId", req.getLocation() == null ? "" : String.valueOf(req.getLocation().getId()),
                                    "assetId", req.getAsset() == null ? "" : String.valueOf(req.getAsset().getId()),
                                    "categoryId", req.getCategory() == null ? "" : String.valueOf(req.getCategory().getId())
                            ));
                }
            });
            case WORK_ORDER -> workOrderRepository.findById(approvalRequest.getEntityId()).ifPresent(wo -> {
                if (wo.getStatus() == Status.ON_HOLD) {
                    wo.setStatus(Status.OPEN);
                    workOrderRepository.save(wo);
                }
            });
            case INVOICE -> invoiceRepository.findById(approvalRequest.getEntityId()).ifPresent(inv -> {
                if (inv.getStatus() == InvoiceStatus.DRAFT && inv.getLines() != null && !inv.getLines().isEmpty()) {
                    Date now = new Date();
                    long termMillis = CustomerInvoiceService.DEFAULT_DUE_DAYS * 86_400_000L;
                    if (inv.getIssueDate() != null && inv.getDueDate() != null
                            && inv.getDueDate().after(inv.getIssueDate())) {
                        termMillis = inv.getDueDate().getTime() - inv.getIssueDate().getTime();
                    }
                    inv.setIssueDate(now);
                    inv.setDueDate(new Date(now.getTime() + termMillis));
                    inv.setStatus(InvoiceStatus.ISSUED);
                    invoiceRepository.save(inv);
                }
            });
        }
        notifyRequesterOutcome(approvalRequest, true);
    }

    private void onFinalRejected(ApprovalRequest approvalRequest) {
        switch (approvalRequest.getEntityType()) {
            case REQUEST -> requestRepository.findById(approvalRequest.getEntityId()).ifPresent(req -> {
                req.setApprovalStatus(ApprovalStatus.REJECTED);
                req.setCancelled(true);
                req.setCancellationReason(approvalRequest.getRejectionReason());
                requestRepository.save(req);
            });
            case WORK_ORDER -> workOrderRepository.findById(approvalRequest.getEntityId()).ifPresent(wo -> {
                wo.setStatus(Status.ON_HOLD);
                workOrderRepository.save(wo);
            });
            case INVOICE -> {
                // Remains DRAFT/unissued with REJECTED approval request visible
            }
        }
        notifyRequesterOutcome(approvalRequest, false);
    }

    public boolean canUserActOnLevel(ApprovalRequest approvalRequest, int level, User user) {
        if (user == null || user.getCompany() == null || approvalRequest.getCompany() == null) return false;
        if (!user.getCompany().getId().equals(approvalRequest.getCompany().getId())) return false;
        if (approvalRequest.getStatus() != ApprovalStatus.PENDING) return false;

        boolean isPortalUser = user.getRole() != null && user.getRole().getCode() == RoleCode.CUSTOMER_PORTAL;
        if (isPortalUser) {
            if (approvalRequest.getCustomer() == null || user.getCustomer() == null
                    || !approvalRequest.getCustomer().getId().equals(user.getCustomer().getId())) {
                return false;
            }
        }

        ApprovalRule rule = approvalRequest.getApprovalRule();
        if (rule == null || rule.getSteps() == null || rule.getSteps().isEmpty()) {
            return isAdminOrSettingsViewer(user);
        }

        Optional<ApprovalStep> stepOpt = rule.getSteps().stream()
                .filter(s -> s.getLevelOrder() == level)
                .findFirst();

        if (stepOpt.isEmpty()) {
            return isAdminOrSettingsViewer(user);
        }

        ApprovalStep step = stepOpt.get();
        if (step.getApproverUser() != null) {
            return step.getApproverUser().getId().equals(user.getId());
        }
        if (step.getApproverRole() != null) {
            if (user.getRole() == null) return false;
            if (step.getApproverRole() == RoleCode.CUSTOMER_PORTAL) {
                return user.getRole().getCode() == RoleCode.CUSTOMER_PORTAL
                        && approvalRequest.getCustomer() != null
                        && user.getCustomer() != null
                        && approvalRequest.getCustomer().getId().equals(user.getCustomer().getId());
            }
            return user.getRole().getCode() == step.getApproverRole();
        }
        return isAdminOrSettingsViewer(user);
    }

    private boolean isUserInvolved(ApprovalRequest req, User user) {
        if (req.getRequestedBy() != null && req.getRequestedBy().getId().equals(user.getId())) {
            return true;
        }
        if (user.getRole() != null && user.getRole().getCode() == RoleCode.CUSTOMER_PORTAL) {
            return req.getCustomer() != null && user.getCustomer() != null
                    && req.getCustomer().getId().equals(user.getCustomer().getId());
        }
        if (req.getDecisions() != null && req.getDecisions().stream()
                .anyMatch(d -> d.getDecidedBy() != null && d.getDecidedBy().getId().equals(user.getId()))) {
            return true;
        }
        ApprovalRule rule = req.getApprovalRule();
        if (rule != null && rule.getSteps() != null) {
            return rule.getSteps().stream().anyMatch(step ->
                    (step.getApproverUser() != null && step.getApproverUser().getId().equals(user.getId()))
                            || (step.getApproverRole() != null && user.getRole() != null
                            && step.getApproverRole() == user.getRole().getCode()));
        }
        return false;
    }

    private boolean isAdminOrSettingsViewer(User user) {
        if (user.getRole() == null) return false;
        if (user.getRole().getCode() == RoleCode.ADMIN || user.getRole().getCode() == RoleCode.LIMITED_ADMIN) {
            return true;
        }
        return user.getRole().getViewPermissions() != null
                && user.getRole().getViewPermissions().contains(PermissionEntity.SETTINGS);
    }

    private void notifyApproversForLevel(ApprovalRequest approvalRequest, int level) {
        try {
            Long companyId = approvalRequest.getCompany().getId();
            List<User> candidates = new ArrayList<>(userRepository.findByCompany_Id(companyId));
            List<User> approvers = candidates.stream()
                    .filter(User::isEnabled)
                    .filter(u -> canUserActOnLevel(approvalRequest, level, u))
                    .collect(Collectors.toList());
            if (approvers.isEmpty()) return;
            String message = "Approval required (Level " + level + "/" + approvalRequest.getTotalLevels() + ") for "
                    + approvalRequest.getEntityType() + " #" + approvalRequest.getEntityId();
            List<Notification> notifications = approvers.stream()
                    .map(u -> new Notification(message, u, NotificationType.INFO, approvalRequest.getId()))
                    .collect(Collectors.toList());
            notificationService.createMultiple(notifications, true, "Pending approval");
        } catch (Exception e) {
            log.warn("Could not notify approvers for approval request {}: {}", approvalRequest.getId(), e.getMessage());
        }
    }

    private void notifyRequesterOutcome(ApprovalRequest approvalRequest, boolean approved) {
        try {
            if (approvalRequest.getRequestedBy() == null) return;
            String message = approvalRequest.getEntityType() + " #" + approvalRequest.getEntityId()
                    + (approved ? " was approved" : " was rejected: " + approvalRequest.getRejectionReason());
            notificationService.createMultiple(
                    Collections.singletonList(new Notification(message, approvalRequest.getRequestedBy(),
                            NotificationType.INFO, approvalRequest.getId())),
                    true,
                    approved ? "Approval completed" : "Approval rejected"
            );
        } catch (Exception e) {
            log.warn("Could not notify requester for approval request {}: {}", approvalRequest.getId(), e.getMessage());
        }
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

    // ---------------------------------------------------------------- DTO mapping

    ApprovalRuleShowDTO toRuleShowDto(ApprovalRule rule) {
        List<ApprovalStepDTO> stepDtos = rule.getSteps() == null ? Collections.emptyList()
                : rule.getSteps().stream()
                .sorted(Comparator.comparingInt(ApprovalStep::getLevelOrder))
                .map(s -> ApprovalStepDTO.builder()
                        .id(s.getId())
                        .levelOrder(s.getLevelOrder())
                        .approverRole(s.getApproverRole())
                        .approverUserId(s.getApproverUser() == null ? null : s.getApproverUser().getId())
                        .approverUserName(s.getApproverUser() == null ? null : s.getApproverUser().getFullName())
                        .slaHours(s.getSlaHours())
                        .build())
                .collect(Collectors.toList());
        return ApprovalRuleShowDTO.builder()
                .id(rule.getId())
                .name(rule.getName())
                .entityType(rule.getEntityType())
                .minAmountThreshold(rule.getMinAmountThreshold())
                .priorityFilter(rule.getPriorityFilter())
                .requiredLevels(rule.getRequiredLevels())
                .active(rule.isActive())
                .steps(stepDtos)
                .createdAt(rule.getCreatedAt())
                .build();
    }

    ApprovalRequestShowDTO toRequestShowDto(ApprovalRequest req, User viewer) {
        String entityTitle = "#" + req.getEntityId();
        String entityCustomId = null;
        if (req.getEntityType() == ApprovalEntityType.REQUEST) {
            Optional<Request> r = requestRepository.findById(req.getEntityId());
            if (r.isPresent()) {
                entityTitle = r.get().getTitle();
                entityCustomId = r.get().getCustomId();
            }
        } else if (req.getEntityType() == ApprovalEntityType.WORK_ORDER) {
            Optional<WorkOrder> w = workOrderRepository.findById(req.getEntityId());
            if (w.isPresent()) {
                entityTitle = w.get().getTitle();
                entityCustomId = w.get().getCustomId();
            }
        } else if (req.getEntityType() == ApprovalEntityType.INVOICE) {
            Optional<CustomerInvoice> inv = invoiceRepository.findById(req.getEntityId());
            if (inv.isPresent()) {
                entityTitle = inv.get().getInvoiceNumber();
                entityCustomId = inv.get().getInvoiceNumber();
            }
        }

        List<ApprovalDecisionDTO> decisionDtos = req.getDecisions() == null ? Collections.emptyList()
                : req.getDecisions().stream()
                .sorted(Comparator.comparingInt(ApprovalDecision::getLevelOrder))
                .map(d -> ApprovalDecisionDTO.builder()
                        .id(d.getId())
                        .levelOrder(d.getLevelOrder())
                        .decision(d.getDecision())
                        .decidedById(d.getDecidedBy() == null ? null : d.getDecidedBy().getId())
                        .decidedByName(d.getDecidedBy() == null ? null : d.getDecidedBy().getFullName())
                        .comment(d.getComment())
                        .decidedAt(d.getDecidedAt())
                        .build())
                .collect(Collectors.toList());

        return ApprovalRequestShowDTO.builder()
                .id(req.getId())
                .approvalRuleId(req.getApprovalRule() == null ? null : req.getApprovalRule().getId())
                .approvalRuleName(req.getApprovalRule() == null ? null : req.getApprovalRule().getName())
                .entityType(req.getEntityType())
                .entityId(req.getEntityId())
                .entityTitle(entityTitle)
                .entityCustomId(entityCustomId)
                .currentLevel(req.getCurrentLevel())
                .totalLevels(req.getTotalLevels())
                .status(req.getStatus())
                .requestedById(req.getRequestedBy() == null ? null : req.getRequestedBy().getId())
                .requestedByName(req.getRequestedBy() == null ? null : req.getRequestedBy().getFullName())
                .customerId(req.getCustomer() == null ? null : req.getCustomer().getId())
                .customerName(req.getCustomer() == null ? null : req.getCustomer().getName())
                .amount(req.getAmount())
                .notes(req.getNotes())
                .rejectionReason(req.getRejectionReason())
                .decisions(decisionDtos)
                .canCurrentUserAct(viewer != null && canUserActOnLevel(req, req.getCurrentLevel(), viewer))
                .createdAt(req.getCreatedAt())
                .updatedAt(req.getUpdatedAt())
                .build();
    }
}
