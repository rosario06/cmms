package com.grash.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.grash.dto.automation.AutomationActionDTO;
import com.grash.dto.automation.AutomationConditionDTO;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AutomationEngineServiceTest {

    @Mock
    private AutomationWorkflowRepository workflowRepository;
    @Mock
    private AutomationExecutionLogRepository executionLogRepository;
    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private TeamRepository teamRepository;
    @Mock
    private WorkOrderCategoryRepository workOrderCategoryRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private CustomSequenceService customSequenceService;
    @Mock
    private WorkOrderService workOrderService;

    private AutomationEngineService engine;
    private Company company;

    @BeforeEach
    void setUp() {
        engine = new AutomationEngineService(
                workflowRepository,
                executionLogRepository,
                workOrderRepository,
                userRepository,
                teamRepository,
                workOrderCategoryRepository,
                notificationService,
                customSequenceService,
                new ObjectMapper()
        );
        engine.setWorkOrderService(workOrderService);

        company = new Company();
        company.setId(1L);
    }

    @Test
    void trigger_checklistFailed_executesMultipleChainedActionsAndLogsSuccess() throws Exception {
        ObjectMapper om = new ObjectMapper();
        AutomationWorkflow wf = new AutomationWorkflow();
        wf.setId(7L);
        wf.setCompany(company);
        wf.setName("Checklist Failure Escalation");
        wf.setTriggerEvent(AutomationTriggerEvent.CHECKLIST_ITEM_FAILED);
        wf.setActive(true);
        wf.setConditionsJson(om.writeValueAsString(List.of(
                AutomationConditionDTO.builder().field("taskValue").operator("EQUALS").value("FAIL").build()
        )));
        wf.setActionsJson(om.writeValueAsString(List.of(
                AutomationActionDTO.builder()
                        .type("CREATE_WORK_ORDER")
                        .params(Map.of("title", "Corrective inspection follow-up", "priority", "HIGH"))
                        .build(),
                AutomationActionDTO.builder()
                        .type("CHANGE_PRIORITY")
                        .params(Map.of("priority", "HIGH"))
                        .build(),
                AutomationActionDTO.builder()
                        .type("SEND_NOTIFICATION")
                        .params(Map.of("title", "Checklist Failed", "message", "Action required"))
                        .build()
        )));

        WorkOrder sourceWo = new WorkOrder();
        sourceWo.setId(99L);
        sourceWo.setCustomId("WO000099");
        sourceWo.setTitle("Monthly Check");
        sourceWo.setCompany(company);
        sourceWo.setPriority(Priority.LOW);

        User admin = new User();
        admin.setId(1L);
        admin.setEnabled(true);
        admin.setRole(Role.builder().code(RoleCode.ADMIN).roleType(RoleType.ROLE_CLIENT).name("Admin").build());

        when(workflowRepository.findByCompany_IdAndTriggerEventAndActiveTrue(1L, AutomationTriggerEvent.CHECKLIST_ITEM_FAILED))
                .thenReturn(List.of(wf));
        when(workOrderRepository.findById(99L)).thenReturn(Optional.of(sourceWo));
        when(workOrderRepository.findByIdAndCompany_Id(99L, 1L)).thenReturn(Optional.of(sourceWo));
        when(workOrderService.create(any(WorkOrder.class), eq(company))).thenAnswer(inv -> {
            WorkOrder created = inv.getArgument(0);
            created.setId(100L);
            created.setCustomId("WO000100");
            return created;
        });
        when(userRepository.findByCompany_Id(1L)).thenReturn(List.of(admin));

        engine.trigger(
                AutomationTriggerEvent.CHECKLIST_ITEM_FAILED,
                company,
                500L,
                Map.of("workOrderId", "99", "taskLabel", "Pressure Check", "taskValue", "FAIL")
        );

        assertEquals(Priority.HIGH, sourceWo.getPriority());
        verify(workOrderService).create(any(WorkOrder.class), eq(company));
        verify(notificationService).createMultiple(anyList(), eq(true), eq("Checklist Failed"));

        ArgumentCaptor<AutomationExecutionLog> logCaptor = ArgumentCaptor.forClass(AutomationExecutionLog.class);
        verify(executionLogRepository).save(logCaptor.capture());
        AutomationExecutionLog savedLog = logCaptor.getValue();
        assertEquals(AutomationExecutionStatus.SUCCESS, savedLog.getStatus());
        assertEquals(500L, savedLog.getTriggerEntityId());
        assertTrue(savedLog.getExecutedActionsSummary().contains("WO000100"));
        assertTrue(savedLog.getExecutedActionsSummary().contains("HIGH"));
    }

    @Test
    void trigger_whenActionFails_recordsFailedExecutionLog() throws Exception {
        ObjectMapper om = new ObjectMapper();
        AutomationWorkflow wf = new AutomationWorkflow();
        wf.setId(8L);
        wf.setCompany(company);
        wf.setName("Broken Action");
        wf.setTriggerEvent(AutomationTriggerEvent.WORK_ORDER_CREATED);
        wf.setActive(true);
        wf.setConditionsJson("[]");
        wf.setActionsJson(om.writeValueAsString(List.of(
                AutomationActionDTO.builder().type("ASSIGN_USER").params(Map.of()).build()
        )));

        when(workflowRepository.findByCompany_IdAndTriggerEventAndActiveTrue(1L, AutomationTriggerEvent.WORK_ORDER_CREATED))
                .thenReturn(List.of(wf));

        engine.trigger(AutomationTriggerEvent.WORK_ORDER_CREATED, company, 42L, Map.of("workOrderId", "42"));

        ArgumentCaptor<AutomationExecutionLog> logCaptor = ArgumentCaptor.forClass(AutomationExecutionLog.class);
        verify(executionLogRepository).save(logCaptor.capture());
        assertEquals(AutomationExecutionStatus.FAILED, logCaptor.getValue().getStatus());
        assertNotNull(logCaptor.getValue().getErrorMessage());
    }
}
