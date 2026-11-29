package com.grash.service;

import com.grash.dto.payment.*;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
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
class MarketplacePaymentServiceTest {

    @InjectMocks
    private MarketplacePaymentService paymentService;

    @Mock
    private MarketplaceTransactionRepository transactionRepository;
    @Mock
    private TechnicianPayoutRepository payoutRepository;
    @Mock
    private TechnicianProfileRepository technicianProfileRepository;
    @Mock
    private WorkOrderRepository workOrderRepository;
    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private IntegrationConfigRepository integrationConfigRepository;

    @Test
    void checkoutCalculatesCommissionSplitAndCreditsTechnicianReadyForPayout() {
        Company company = new Company();
        company.setId(2L);

        User tech = new User();
        tech.setId(5L);
        tech.setFirstName("Carlos");
        tech.setLastName("Mendez");

        TechnicianProfile profile = new TechnicianProfile();
        profile.setId(50L);
        profile.setUser(tech);
        profile.setCompletedJobsCount(3);

        User client = new User();
        client.setId(12L);
        client.setCompany(company);
        Role adminRole = new Role();
        adminRole.setCode(RoleCode.ADMIN);
        client.setRole(adminRole);

        WorkOrder wo = new WorkOrder();
        wo.setId(99L);
        wo.setCustomId("WO000099");
        wo.setTitle("Instalacion Inverter");
        wo.setCompany(company);
        wo.setPrimaryUser(tech);
        wo.setTotalBillableAmount(5000.0);

        IntegrationConfig cfg = new IntegrationConfig();
        cfg.setPaymentProvider(PaymentProvider.AZUL);
        cfg.setPaymentEnvironment(PaymentEnvironment.SANDBOX);
        cfg.setPlatformCommissionPercent(12.0);

        when(workOrderRepository.findByIdAndCompany_Id(99L, 2L)).thenReturn(Optional.of(wo));
        when(transactionRepository.findFirstByWorkOrder_IdAndPaymentStatusOrderByPaidAtDesc(99L, MarketplacePaymentStatus.CAPTURED))
                .thenReturn(Optional.empty());
        when(integrationConfigRepository.findByCompanyId(2L)).thenReturn(Optional.of(cfg));
        when(invoiceRepository.findAll()).thenReturn(Collections.emptyList());
        when(technicianProfileRepository.findByUser_Id(5L)).thenReturn(Optional.of(profile));
        when(transactionRepository.save(any(MarketplaceTransaction.class))).thenAnswer(inv -> {
            MarketplaceTransaction tx = inv.getArgument(0);
            tx.setId(201L);
            return tx;
        });

        MarketplaceTransactionDTO res = paymentService.checkoutWorkOrder(99L,
                MarketplaceCheckoutRequestDTO.builder().build(), client);

        assertEquals(5000.0, res.getGrossAmount());
        assertEquals(12.0, res.getPlatformCommissionPercent());
        assertEquals(600.0, res.getPlatformCommissionAmount());
        assertEquals(4400.0, res.getTechnicianNetAmount());
        assertEquals(PaymentProvider.AZUL, res.getPaymentProvider());
        assertEquals(MarketplacePaymentStatus.CAPTURED, res.getPaymentStatus());
        assertEquals(MarketplacePayoutStatus.READY_FOR_PAYOUT, res.getPayoutStatus());
        assertEquals(4, profile.getCompletedJobsCount());
    }
}
