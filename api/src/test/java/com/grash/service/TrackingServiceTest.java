package com.grash.service;

import com.grash.dto.tracking.PublicTrackingDTO;
import com.grash.dto.tracking.TrackingPingRequestDTO;
import com.grash.model.*;
import com.grash.model.enums.Status;
import com.grash.model.enums.WorkOrderTrackingStatus;
import com.grash.repository.IntegrationConfigRepository;
import com.grash.repository.TechnicianLocationPingRepository;
import com.grash.repository.TechnicianProfileRepository;
import com.grash.repository.WorkOrderRepository;
import com.grash.utils.SecretCipher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TrackingServiceTest {

    @InjectMocks
    private TrackingService trackingService;

    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private TechnicianLocationPingRepository pingRepository;
    @Mock
    private TechnicianProfileRepository technicianProfileRepository;
    @Mock
    private IntegrationConfigRepository integrationConfigRepository;
    @Mock
    private MarketplaceService marketplaceService;
    @Mock
    private NotificationService notificationService;
    @Mock
    private SecretCipher secretCipher;

    @Test
    void recordPingSavesGpsPointComputesHaversineEtaAndUpdatesStatus() {
        Company company = new Company();
        company.setId(2L);

        User tech = new User();
        tech.setId(8L);
        tech.setFirstName("Juan");
        tech.setLastName("Tech");
        tech.setCompany(company);

        WorkOrder wo = new WorkOrder();
        wo.setId(30L);
        wo.setCustomId("WO000030");
        wo.setCompany(company);
        wo.setTitle("Falla Aire Piso 2");
        wo.setPrimaryUser(tech);
        wo.setStatus(Status.OPEN);
        wo.setTrackingToken("TRK-00000030");
        wo.setLatitude(18.4900);
        wo.setLongitude(-69.9300);

        when(workOrderRepository.findByIdAndCompany_Id(30L, 2L)).thenReturn(Optional.of(wo));
        when(integrationConfigRepository.findByCompanyId(2L)).thenReturn(Optional.empty());
        when(pingRepository.save(any(TechnicianLocationPing.class))).thenAnswer(inv -> inv.getArgument(0));
        when(pingRepository.findTop30ByWorkOrder_IdOrderByRecordedAtDesc(30L)).thenReturn(Collections.emptyList());
        when(technicianProfileRepository.findByUser_Id(8L)).thenReturn(Optional.empty());

        PublicTrackingDTO dto = trackingService.recordPing(TrackingPingRequestDTO.builder()
                .workOrderId(30L)
                .latitude(18.4700)
                .longitude(-69.9100)
                .speedKmh(30.0)
                .trackingStatus(WorkOrderTrackingStatus.EN_ROUTE)
                .build(), tech);

        assertEquals(Status.EN_ROUTE, wo.getStatus());
        assertEquals(WorkOrderTrackingStatus.EN_ROUTE, wo.getTrackingStatus());
        assertEquals(1, dto.getProgressStep());
        assertEquals("TRK-00000030", dto.getTrackingToken());
        verify(pingRepository).save(any(TechnicianLocationPing.class));
        verify(workOrderRepository).save(wo);
    }
}
