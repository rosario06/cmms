package com.grash.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.grash.dto.marketplace.SmartAssignRequestDTO;
import com.grash.dto.marketplace.TechnicianProfileDTO;
import com.grash.model.*;
import com.grash.model.enums.TechnicianAvailability;
import com.grash.model.enums.WorkOrderTrackingStatus;
import com.grash.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MarketplaceServiceTest {

    @InjectMocks
    private MarketplaceService marketplaceService;

    @Mock
    private TechnicianProfileRepository technicianProfileRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private LocationRepository locationRepository;
    @Mock
    private AssetRepository assetRepository;
    @Mock
    private IntegrationConfigRepository integrationConfigRepository;
    @Mock
    private CustomSequenceService customSequenceService;
    @Mock
    private NotificationService notificationService;
    @Mock
    private MessageSource messageSource;
    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void searchTechniciansFiltersByRadiusSpecialtyAndSortsByDistance() {
        Company company = new Company();
        company.setId(2L);

        User caller = new User();
        caller.setCompany(company);

        IntegrationConfig cfg = new IntegrationConfig();
        cfg.setSearchRadiusKm(20.0);
        when(integrationConfigRepository.findByCompanyId(2L)).thenReturn(Optional.of(cfg));

        TechnicianProfile near = makeProfile(1L, "Carlos Tech", 18.4870, -69.9320,
                TechnicianAvailability.ONLINE, "[\"HVAC\",\"ELECTRICIDAD\"]", 4.9, 1500.0);
        TechnicianProfile far = makeProfile(2L, "Pedro Far", 19.4500, -70.6900,
                TechnicianAvailability.ONLINE, "[\"HVAC\"]", 5.0, 1200.0);
        TechnicianProfile offline = makeProfile(3L, "Luis Offline", 18.4865, -69.9315,
                TechnicianAvailability.OFFLINE, "[\"HVAC\"]", 5.0, 1000.0);

        when(technicianProfileRepository.findByCompany_Id(2L)).thenReturn(List.of(near, far, offline));

        List<TechnicianProfileDTO> results = marketplaceService.searchTechnicians(
                caller, 18.4861, -69.9312, "HVAC", "DISTANCE");

        assertEquals(1, results.size());
        assertEquals("Carlos Tech Doe", results.get(0).getFullName());
        assertNotNull(results.get(0).getDistanceKm());
        assertTrue(results.get(0).getDistanceKm() < 1.0);
        assertNotNull(results.get(0).getEstimatedArrivalMinutes());
    }

    @Test
    void smartAssignPicksOptimalOnlineNearbyTechnician() {
        Company company = new Company();
        company.setId(2L);

        User caller = new User();
        caller.setCompany(company);

        WorkOrder wo = new WorkOrder();
        wo.setId(77L);
        wo.setCompany(company);
        wo.setTitle("Reparar Chiller");
        wo.setLatitude(18.4861);
        wo.setLongitude(-69.9312);

        TechnicianProfile busyFar = makeProfile(10L, "Busy Far", 18.6000, -70.0500,
                TechnicianAvailability.BUSY, "[\"PLOMERIA\"]", 4.2, 1200.0);
        TechnicianProfile onlineNear = makeProfile(11L, "Optimal Near", 18.4890, -69.9300,
                TechnicianAvailability.ONLINE, "[\"HVAC\"]", 4.9, 1600.0);

        when(workOrderRepository.findByIdAndCompany_Id(77L, 2L)).thenReturn(Optional.of(wo));
        when(technicianProfileRepository.findByCompany_Id(2L)).thenReturn(List.of(busyFar, onlineNear));
        when(messageSource.getMessage(anyString(), any(), any())).thenReturn("Assigned");

        TechnicianProfileDTO assigned = marketplaceService.smartAssignWorkOrder(
                77L, SmartAssignRequestDTO.builder().autoSelect(true).preferredSpecialty("HVAC").build(), caller);

        assertEquals("Optimal Near Doe", assigned.getFullName());
        assertEquals(onlineNear.getUser(), wo.getPrimaryUser());
        assertEquals(WorkOrderTrackingStatus.ASSIGNED, wo.getTrackingStatus());
        assertNotNull(wo.getTrackingToken());
        verify(workOrderRepository).save(wo);
    }

    private TechnicianProfile makeProfile(Long userId, String first, double lat, double lng,
                                          TechnicianAvailability avail, String specsJson,
                                          double rating, double rate) {
        User u = new User();
        u.setId(userId);
        u.setFirstName(first);
        u.setLastName("Doe");
        u.setEnabled(true);
        TechnicianProfile p = new TechnicianProfile();
        p.setId(userId + 100);
        p.setUser(u);
        p.setCurrentLat(lat);
        p.setCurrentLng(lng);
        p.setAvailabilityStatus(avail);
        p.setSpecialtiesJson(specsJson);
        p.setAverageRating(rating);
        p.setHourlyRate(rate);
        p.setServiceRadiusKm(25.0);
        p.setMarketplaceVerified(true);
        return p;
    }
}
