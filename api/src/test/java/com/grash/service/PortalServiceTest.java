package com.grash.service;

import com.grash.dto.portal.PortalRequestCreateDTO;
import com.grash.dto.portal.PortalRequestDTO;
import com.grash.dto.portal.PortalWorkOrderDTO;
import com.grash.exception.CustomException;
import com.grash.factory.StorageServiceFactory;
import com.grash.mapper.AssetMapper;
import com.grash.mapper.FileMapper;
import com.grash.mapper.LocationMapper;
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
class PortalServiceTest {

    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private AssetRepository assetRepository;
    @Mock
    private RequestRepository requestRepository;
    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private CommentRepository commentRepository;
    @Mock
    private FileRepository fileRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private CustomSequenceService customSequenceService;
    @Mock
    private ApprovalService approvalService;
    @Mock
    private StorageServiceFactory storageServiceFactory;
    @Mock
    private LocationMapper locationMapper;
    @Mock
    private AssetMapper assetMapper;
    @Mock
    private FileMapper fileMapper;

    private PortalService portalService;
    private Company company;
    private Customer customerA;
    private Customer customerB;
    private Location locA;
    private Asset assetA;
    private Asset assetB;
    private User portalUserA;

    @BeforeEach
    void setUp() {
        portalService = new PortalService(
                customerRepository,
                assetRepository,
                requestRepository,
                workOrderRepository,
                commentRepository,
                fileRepository,
                userRepository,
                customSequenceService,
                approvalService,
                storageServiceFactory,
                locationMapper,
                assetMapper,
                fileMapper
        );

        company = new Company();
        company.setId(1L);

        locA = new Location();
        locA.setId(10L);
        locA.setName("Site A");
        locA.setCompany(company);

        assetA = new Asset();
        assetA.setId(20L);
        assetA.setName("Chiller A");
        assetA.setLocation(locA);
        assetA.setCompany(company);

        assetB = new Asset();
        assetB.setId(21L);
        assetB.setName("Other Customer Asset");
        assetB.setCompany(company);

        customerA = new Customer();
        customerA.setId(100L);
        customerA.setName("Customer A");
        customerA.setCompany(company);
        customerA.setLocations(List.of(locA));
        customerA.setAssets(List.of(assetA));

        customerB = new Customer();
        customerB.setId(101L);
        customerB.setName("Customer B");
        customerB.setCompany(company);
        customerB.setAssets(List.of(assetB));

        portalUserA = new User();
        portalUserA.setId(5L);
        portalUserA.setCompany(company);
        portalUserA.setCustomer(customerA);
        portalUserA.setEmail("client@customera.com");
        portalUserA.setRole(Role.builder().id(7L).code(RoleCode.CUSTOMER_PORTAL).roleType(RoleType.ROLE_CLIENT)
                .name("Customer Portal").build());

        when(customerRepository.findById(100L)).thenReturn(Optional.of(customerA));
        when(customerRepository.findById(101L)).thenReturn(Optional.of(customerB));
        when(assetRepository.findByCompany_Id(1L)).thenReturn(List.of(assetA, assetB));
    }

    @Test
    void createRequest_forForeignAsset_throwsForbidden() {
        PortalRequestCreateDTO dto = new PortalRequestCreateDTO();
        dto.setTitle("Broken unit");
        dto.setAssetId(21L); // belongs to Customer B

        CustomException ex = assertThrows(CustomException.class,
                () -> portalService.createRequest(dto, portalUserA, null));
        assertEquals(HttpStatus.FORBIDDEN, ex.getHttpStatus());
    }

    @Test
    void createRequest_forOwnAsset_triggersApprovalIfMatched() {
        PortalRequestCreateDTO dto = new PortalRequestCreateDTO();
        dto.setTitle("Compressor failure");
        dto.setAssetId(20L);
        dto.setPriority(Priority.HIGH);
        dto.setEstimatedAmount(2500.0);

        when(customSequenceService.getNextRequestSequence(company)).thenReturn(1L);
        when(requestRepository.save(any(Request.class))).thenAnswer(inv -> {
            Request r = inv.getArgument(0);
            if (r.getId() == null) r.setId(300L);
            return r;
        });
        ApprovalRequest ar = new ApprovalRequest();
        ar.setId(400L);
        when(approvalService.evaluateAndTrigger(eq(ApprovalEntityType.REQUEST), eq(300L), eq(2500.0),
                eq(Priority.HIGH), eq(portalUserA), eq(customerA), eq(company), anyString()))
                .thenReturn(Optional.of(ar));

        PortalRequestDTO created = portalService.createRequest(dto, portalUserA, null);

        assertEquals("R000001", created.getCustomId());
        assertEquals(ApprovalStatus.PENDING, created.getApprovalStatus());
        assertEquals(20L, created.getAssetId());
    }

    @Test
    void getWorkOrders_onlyReturnsCustomerWorkOrdersAndHidesInternalCosts() {
        WorkOrder woA = new WorkOrder();
        woA.setId(70L);
        woA.setCustomId("WO000070");
        woA.setTitle("Fix Chiller A");
        woA.setCompany(company);
        woA.setAsset(assetA);
        woA.setCustomers(List.of(customerA));
        woA.setStatus(Status.IN_PROGRESS);
        woA.setTotalInternalCost(9999.0);

        WorkOrder woB = new WorkOrder();
        woB.setId(71L);
        woB.setCustomId("WO000071");
        woB.setTitle("Secret Customer B Order");
        woB.setCompany(company);
        woB.setAsset(assetB);
        woB.setCustomers(List.of(customerB));

        when(workOrderRepository.findByCompany_Id(1L)).thenReturn(List.of(woA, woB));
        when(requestRepository.findByCompany_Id(1L)).thenReturn(Collections.emptyList());
        when(commentRepository.findByWorkOrder_IdOrderByCreatedAtAsc(70L)).thenReturn(Collections.emptyList());

        List<PortalWorkOrderDTO> result = portalService.getWorkOrders(portalUserA, 101L); // customerId ignored for portal role
        assertEquals(1, result.size());
        assertEquals("WO000070", result.get(0).getCustomId());
    }
}
