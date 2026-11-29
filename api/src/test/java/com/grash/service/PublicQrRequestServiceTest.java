package com.grash.service;

import com.grash.dto.publicqr.PublicAssetQrDTO;
import com.grash.dto.publicqr.PublicQrRequestCreateDTO;
import com.grash.dto.publicqr.PublicQrRequestResponseDTO;
import com.grash.exception.CustomException;
import com.grash.factory.StorageServiceFactory;
import com.grash.mapper.FileMapper;
import com.grash.model.*;
import com.grash.model.enums.ApprovalStatus;
import com.grash.model.enums.Priority;
import com.grash.repository.AssetRepository;
import com.grash.repository.FileRepository;
import com.grash.repository.RequestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PublicQrRequestServiceTest {

    @InjectMocks
    private PublicQrRequestService publicQrRequestService;

    @Mock
    private AssetRepository assetRepository;
    @Mock
    private RequestRepository requestRepository;
    @Mock
    private RequestService requestService;
    @Mock
    private FileRepository fileRepository;
    @Mock
    private FileMapper fileMapper;
    @Mock
    private CustomSequenceService customSequenceService;
    @Mock
    private StorageServiceFactory storageServiceFactory;
    @Mock
    private RateLimiterService rateLimiterService;

    @Test
    void getAssetByQrCodeBuildsSafeContextAndLocationHierarchy() {
        Company company = new Company();
        company.setId(2L);
        company.setName("Kelo Industries");

        Location building = new Location();
        building.setId(10L);
        building.setName("Edificio 2");

        Location floor = new Location();
        floor.setId(11L);
        floor.setName("Piso 2");
        floor.setParentLocation(building);

        Location dept = new Location();
        dept.setId(12L);
        dept.setName("Departamento de Tecnologia");
        dept.setParentLocation(floor);

        AssetCategory category = new AssetCategory();
        category.setName("Climatizacion");

        Customer customer = new Customer();
        customer.setName("Banco Caribe");

        Asset asset = new Asset();
        asset.setId(55L);
        asset.setName("Chiller Trane #4");
        asset.setPublicQrCode("AST-000055");
        asset.setModel("CGAM-120");
        asset.setSerialNumber("SN-8892");
        asset.setAcquisitionCost(99500.0);
        asset.setCategory(category);
        asset.setLocation(dept);
        asset.setCustomers(List.of(customer));
        asset.setCompany(company);

        when(assetRepository.findByPublicQrCodeIgnoreCase("AST-000055")).thenReturn(Optional.of(asset));

        PublicAssetQrDTO dto = publicQrRequestService.getAssetByQrCode("AST-000055");

        assertEquals(55L, dto.getId());
        assertEquals("Chiller Trane #4", dto.getName());
        assertEquals("AST-000055", dto.getPublicQrCode());
        assertEquals("Edificio 2 > Piso 2 > Departamento de Tecnologia", dto.getLocationHierarchy());
        assertEquals("Climatizacion", dto.getCategoryName());
        assertEquals("Banco Caribe", dto.getCustomerName());
        assertEquals("Kelo Industries", dto.getCompanyName());
    }

    @Test
    void getAssetByQrCodeThrowsNotFoundForUnknownCode() {
        when(assetRepository.findByPublicQrCodeIgnoreCase("AST-UNKNOWN")).thenReturn(Optional.empty());
        assertThrows(CustomException.class, () -> publicQrRequestService.getAssetByQrCode("AST-UNKNOWN"));
    }

    @Test
    void createFromQrLinksAssetLocationFilesAndTriggersNotifications() {
        Company company = new Company();
        company.setId(2L);
        company.setName("Kelo Industries");

        Location dept = new Location();
        dept.setId(12L);
        dept.setName("Sala Servidores");

        Customer customer = new Customer();
        customer.setId(7L);
        customer.setName("Cliente Demo");

        Asset asset = new Asset();
        asset.setId(20L);
        asset.setName("UPS APC 20KVA");
        asset.setPublicQrCode("AST-000020");
        asset.setCompany(company);
        asset.setLocation(dept);
        asset.setCustomers(List.of(customer));

        File photo = new File();
        photo.setId(91L);
        photo.setCompany(company);

        when(assetRepository.findByPublicQrCodeIgnoreCase("AST-000020")).thenReturn(Optional.of(asset));
        when(fileRepository.findById(91L)).thenReturn(Optional.of(photo));
        when(customSequenceService.getNextRequestSequence(company)).thenReturn(14L);
        when(requestRepository.saveAndFlush(any(Request.class))).thenAnswer(inv -> {
            Request req = inv.getArgument(0);
            req.setId(501L);
            return req;
        });
        when(requestService.notifyAndTriggerAfterQrCreate(any(Request.class), eq(company), eq("Maria Perez"),
                isNull(), eq(customer))).thenAnswer(inv -> {
            Request r = inv.getArgument(0);
            r.setApprovalStatus(ApprovalStatus.PENDING);
            return r;
        });

        PublicQrRequestCreateDTO dto = PublicQrRequestCreateDTO.builder()
                .qrCode("AST-000020")
                .title("Alarma de bateria baja")
                .description("Parpadea LED rojo en el panel frontal")
                .priority(Priority.HIGH)
                .reporterName("Maria Perez")
                .reporterEmail("maria@cliente.do")
                .reporterPhone("809-555-0199")
                .fileIds(Collections.singletonList(91L))
                .build();

        PublicQrRequestResponseDTO res = publicQrRequestService.createFromQr(dto, null);

        assertEquals(501L, res.getId());
        assertEquals("REQ-000014", res.getCustomId());
        assertEquals(ApprovalStatus.PENDING, res.getApprovalStatus());
        assertEquals("Maria Perez", res.getReporterName());
        assertEquals("UPS APC 20KVA", res.getAssetName());

        ArgumentCaptor<Request> captor = ArgumentCaptor.forClass(Request.class);
        verify(requestRepository).saveAndFlush(captor.capture());
        Request saved = captor.getValue();
        assertEquals(asset, saved.getAsset());
        assertEquals(dept, saved.getLocation());
        assertEquals(1, saved.getFiles().size());
        assertEquals(photo, saved.getImage());
        assertEquals("Maria Perez | maria@cliente.do | 809-555-0199", saved.getContact());
    }
}
