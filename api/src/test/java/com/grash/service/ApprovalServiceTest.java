package com.grash.service;

import com.grash.dto.approval.ApprovalRequestShowDTO;
import com.grash.dto.approval.ApprovalRespondDTO;
import com.grash.dto.approval.ApprovalRulePostDTO;
import com.grash.dto.approval.ApprovalStepDTO;
import com.grash.exception.CustomException;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ApprovalServiceTest {

    @Mock
    private ApprovalRuleRepository approvalRuleRepository;
    @Mock
    private ApprovalRequestRepository approvalRequestRepository;
    @Mock
    private ApprovalDecisionRepository approvalDecisionRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private RequestRepository requestRepository;
    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private RequestService requestService;
    @Mock
    private AutomationEngineService automationEngineService;

    private ApprovalService approvalService;
    private Company company;
    private User admin;
    private User supervisor;
    private User requester;

    @BeforeEach
    void setUp() {
        approvalService = new ApprovalService(
                approvalRuleRepository,
                approvalRequestRepository,
                approvalDecisionRepository,
                userRepository,
                notificationService,
                requestRepository,
                workOrderRepository,
                invoiceRepository
        );
        approvalService.setRequestService(requestService);
        approvalService.setAutomationEngineService(automationEngineService);

        company = new Company();
        company.setId(1L);

        admin = userWith(10L, RoleCode.ADMIN, Set.of(PermissionEntity.SETTINGS));
        supervisor = userWith(11L, RoleCode.LIMITED_ADMIN, Set.of(PermissionEntity.WORK_ORDERS));
        requester = userWith(12L, RoleCode.REQUESTER, Set.of(PermissionEntity.REQUESTS));

        when(approvalRequestRepository.save(any())).thenAnswer(inv -> {
            ApprovalRequest req = inv.getArgument(0);
            if (req.getId() == null) req.setId(100L);
            return req;
        });
        when(approvalDecisionRepository.save(any())).thenAnswer(inv -> {
            ApprovalDecision dec = inv.getArgument(0);
            if (dec.getId() == null) dec.setId(200L);
            return dec;
        });
        when(userRepository.findByCompany_Id(1L)).thenReturn(List.of(admin, supervisor, requester));
    }

    private User userWith(Long id, RoleCode code, Set<PermissionEntity> perms) {
        User u = new User();
        u.setId(id);
        u.setCompany(company);
        u.setFirstName("User");
        u.setLastName(String.valueOf(id));
        u.setEmail("u" + id + "@test.com");
        u.setEnabled(true);
        u.setRole(Role.builder().id(id).code(code).roleType(RoleType.ROLE_CLIENT).name(code.name())
                .viewPermissions(new HashSet<>(perms))
                .createPermissions(new HashSet<>(perms))
                .build());
        return u;
    }

    private ApprovalRule twoLevelRule() {
        ApprovalRule rule = new ApprovalRule();
        rule.setId(5L);
        rule.setCompany(company);
        rule.setName("High Value or Priority");
        rule.setEntityType(ApprovalEntityType.REQUEST);
        rule.setMinAmountThreshold(1000.0);
        rule.setPriorityFilter(Priority.HIGH);
        rule.setRequiredLevels(2);
        rule.setActive(true);

        ApprovalStep s1 = new ApprovalStep();
        s1.setLevelOrder(1);
        s1.setApproverRole(RoleCode.LIMITED_ADMIN);
        s1.setApprovalRule(rule);

        ApprovalStep s2 = new ApprovalStep();
        s2.setLevelOrder(2);
        s2.setApproverRole(RoleCode.ADMIN);
        s2.setApprovalRule(rule);

        rule.setSteps(new ArrayList<>(List.of(s1, s2)));
        return rule;
    }

    @Test
    void evaluateAndTrigger_matchesThresholdOrHighPriority() {
        ApprovalRule rule = twoLevelRule();
        when(approvalRuleRepository.findByCompany_IdAndEntityTypeAndActiveTrue(1L, ApprovalEntityType.REQUEST))
                .thenReturn(List.of(rule));

        Optional<ApprovalRequest> created = approvalService.evaluateAndTrigger(
                ApprovalEntityType.REQUEST, 50L, 1500.0, Priority.LOW, requester, null, company, "Replace chiller");

        assertTrue(created.isPresent());
        assertEquals(1, created.get().getCurrentLevel());
        assertEquals(2, created.get().getTotalLevels());
        assertEquals(ApprovalStatus.PENDING, created.get().getStatus());
    }

    @Test
    void respond_twoLevels_autoCreatesWorkOrderOnFinalApproval() {
        ApprovalRule rule = twoLevelRule();
        ApprovalRequest req = new ApprovalRequest();
        req.setId(100L);
        req.setCompany(company);
        req.setApprovalRule(rule);
        req.setEntityType(ApprovalEntityType.REQUEST);
        req.setEntityId(50L);
        req.setCurrentLevel(1);
        req.setTotalLevels(2);
        req.setStatus(ApprovalStatus.PENDING);
        req.setRequestedBy(requester);

        Request targetRequest = new Request();
        targetRequest.setId(50L);
        targetRequest.setTitle("Replace chiller");
        targetRequest.setCompany(company);
        targetRequest.setPriority(Priority.HIGH);

        when(approvalRequestRepository.findByIdAndCompany_Id(100L, 1L)).thenReturn(Optional.of(req));
        when(requestRepository.findById(50L)).thenReturn(Optional.of(targetRequest));

        // Admin cannot bypass Level 1 assigned to LIMITED_ADMIN
        ApprovalRespondDTO approve = new ApprovalRespondDTO();
        approve.setApproved(true);
        approve.setComment("Looks good");
        CustomException forbidden = assertThrows(CustomException.class, () -> approvalService.respond(100L, approve, admin));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getHttpStatus());

        // Level 1 approved by supervisor -> advances to Level 2
        ApprovalRequestShowDTO afterL1 = approvalService.respond(100L, approve, supervisor);
        assertEquals(ApprovalStatus.PENDING, afterL1.getStatus());
        assertEquals(2, afterL1.getCurrentLevel());
        verify(requestService, never()).createWorkOrderFromRequest(any(), any());

        // Level 2 approved by admin -> APPROVED and creates WorkOrder
        ApprovalRequestShowDTO afterL2 = approvalService.respond(100L, approve, admin);
        assertEquals(ApprovalStatus.APPROVED, afterL2.getStatus());
        assertEquals(2, afterL2.getDecisions().size());
        assertEquals(ApprovalStatus.APPROVED, targetRequest.getApprovalStatus());
        verify(requestService).createWorkOrderFromRequest(targetRequest, admin);
        verify(automationEngineService).trigger(eq(AutomationTriggerEvent.REQUEST_APPROVED), eq(company), eq(50L), any());
    }

    @Test
    void respond_rejectionWithoutReason_throwsBadRequest() {
        ApprovalRule rule = twoLevelRule();
        ApprovalRequest req = new ApprovalRequest();
        req.setId(100L);
        req.setCompany(company);
        req.setApprovalRule(rule);
        req.setEntityType(ApprovalEntityType.REQUEST);
        req.setEntityId(50L);
        req.setCurrentLevel(1);
        req.setStatus(ApprovalStatus.PENDING);

        when(approvalRequestRepository.findByIdAndCompany_Id(100L, 1L)).thenReturn(Optional.of(req));

        ApprovalRespondDTO reject = new ApprovalRespondDTO();
        reject.setApproved(false);
        reject.setComment("  ");

        CustomException ex = assertThrows(CustomException.class, () -> approvalService.respond(100L, reject, supervisor));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getHttpStatus());
    }

    @Test
    void createRule_withoutSettingsPermission_throwsForbidden() {
        ApprovalRulePostDTO dto = new ApprovalRulePostDTO();
        dto.setName("Rule");
        dto.setEntityType(ApprovalEntityType.REQUEST);
        dto.setSteps(List.of(ApprovalStepDTO.builder().levelOrder(1).approverRole(RoleCode.ADMIN).build()));

        CustomException ex = assertThrows(CustomException.class, () -> approvalService.createRule(dto, requester));
        assertEquals(HttpStatus.FORBIDDEN, ex.getHttpStatus());
    }
}
