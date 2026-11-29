package com.grash.service;

import com.grash.dto.payment.*;
import com.grash.exception.CustomException;
import com.grash.model.*;
import com.grash.model.enums.*;
import com.grash.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MarketplacePaymentService {

    private static final double DEFAULT_COMMISSION_PERCENT = 10.0;
    private static final double DEFAULT_CHECKOUT_FALLBACK_AMOUNT = 1500.0;

    private final MarketplaceTransactionRepository transactionRepository;
    private final TechnicianPayoutRepository payoutRepository;
    private final TechnicianProfileRepository technicianProfileRepository;
    private final WorkOrderRepository workOrderRepository;
    private final InvoiceRepository invoiceRepository;
    private final IntegrationConfigRepository integrationConfigRepository;

    @Transactional
    public MarketplaceTransactionDTO checkoutWorkOrder(Long workOrderId, MarketplaceCheckoutRequestDTO dto, User clientUser) {
        Long companyId = clientUser.getCompany().getId();
        WorkOrder workOrder = workOrderRepository.findByIdAndCompany_Id(workOrderId, companyId)
                .orElseThrow(() -> new CustomException("Work order not found", HttpStatus.NOT_FOUND));

        if (clientUser.getRole() != null && clientUser.getRole().getCode() == RoleCode.CUSTOMER_PORTAL) {
            verifyPortalCustomerOwnsWorkOrder(clientUser, workOrder);
        }

        Optional<MarketplaceTransaction> existingCaptured = transactionRepository
                .findFirstByWorkOrder_IdAndPaymentStatusOrderByPaidAtDesc(workOrderId, MarketplacePaymentStatus.CAPTURED);
        if (existingCaptured.isPresent()) {
            throw new CustomException("Work order has already been paid", HttpStatus.BAD_REQUEST);
        }

        IntegrationConfig config = integrationConfigRepository.findByCompanyId(companyId).orElse(null);

        CustomerInvoice invoice = invoiceRepository.findAll().stream()
                .filter(inv -> inv.getCompany() != null && companyId.equals(inv.getCompany().getId()))
                .filter(inv -> inv.getWorkOrder() != null && workOrderId.equals(inv.getWorkOrder().getId()))
                .filter(inv -> inv.getStatus() != InvoiceStatus.CANCELLED)
                .findFirst()
                .orElse(null);

        TechnicianProfile techProfile = workOrder.getPrimaryUser() != null
                ? technicianProfileRepository.findByUser_Id(workOrder.getPrimaryUser().getId()).orElse(null)
                : null;

        double grossAmount = resolveGrossAmount(dto, workOrder, invoice, techProfile);
        double commissionPercent = (config != null && config.getPlatformCommissionPercent() != null)
                ? Math.max(0.0, Math.min(100.0, config.getPlatformCommissionPercent()))
                : DEFAULT_COMMISSION_PERCENT;

        double commissionAmount = round2(grossAmount * commissionPercent / 100.0);
        double technicianNet = round2(grossAmount - commissionAmount);

        PaymentProvider provider = (dto != null && dto.getProvider() != null)
                ? dto.getProvider()
                : (config != null && config.getPaymentProvider() != null ? config.getPaymentProvider() : PaymentProvider.STRIPE);

        String currency = (dto != null && dto.getCurrency() != null && !dto.getCurrency().isBlank())
                ? dto.getCurrency().trim().toUpperCase(Locale.ROOT)
                : (invoice != null && invoice.getCurrency() != null ? invoice.getCurrency() : "DOP");

        Date now = new Date();
        MarketplaceTransaction tx = new MarketplaceTransaction();
        tx.setCompany(workOrder.getCompany());
        tx.setTransactionCode("TXN-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase(Locale.ROOT));
        tx.setWorkOrder(workOrder);
        tx.setCustomerInvoice(invoice);
        tx.setClientUser(clientUser);
        tx.setTechnicianProfile(techProfile);
        tx.setGrossAmount(round2(grossAmount));
        tx.setPlatformCommissionPercent(commissionPercent);
        tx.setPlatformCommissionAmount(commissionAmount);
        tx.setTechnicianNetAmount(technicianNet);
        tx.setCurrency(currency);
        tx.setPaymentProvider(provider);
        tx.setProviderPaymentIntentId(buildProviderIntentId(provider, config, dto));
        tx.setPaymentStatus(MarketplacePaymentStatus.CAPTURED);
        tx.setPayoutStatus(MarketplacePayoutStatus.READY_FOR_PAYOUT);
        tx.setPaidAt(now);

        if (invoice != null && invoice.getStatus() != InvoiceStatus.PAID) {
            invoice.setStatus(InvoiceStatus.PAID);
            invoice.setPaidAt(now);
            invoiceRepository.save(invoice);
        }

        if (techProfile != null) {
            techProfile.setCompletedJobsCount(techProfile.getCompletedJobsCount() + 1);
            technicianProfileRepository.save(techProfile);
        }

        return toTxDto(transactionRepository.save(tx));
    }

    @Transactional(readOnly = true)
    public MarketplaceFinanceSummaryDTO getFinanceSummary(User user) {
        checkFinanceRead(user);
        Long companyId = user.getCompany().getId();
        List<MarketplaceTransaction> txs = transactionRepository.findByCompany_IdOrderByCreatedAtDesc(companyId);
        List<TechnicianPayout> payouts = payoutRepository.findByCompany_IdOrderByCreatedAtDesc(companyId);

        double gross = 0.0;
        double commission = 0.0;
        double pendingPayouts = 0.0;
        double paidOut = 0.0;
        String currency = "DOP";

        Map<Long, List<MarketplaceTransaction>> readyByTech = new LinkedHashMap<>();

        for (MarketplaceTransaction tx : txs) {
            if (tx.getPaymentStatus() == MarketplacePaymentStatus.CAPTURED) {
                gross += tx.getGrossAmount();
                commission += tx.getPlatformCommissionAmount();
                currency = tx.getCurrency();
                if (tx.getPayoutStatus() == MarketplacePayoutStatus.READY_FOR_PAYOUT) {
                    pendingPayouts += tx.getTechnicianNetAmount();
                    if (tx.getTechnicianProfile() != null) {
                        readyByTech.computeIfAbsent(tx.getTechnicianProfile().getId(), k -> new ArrayList<>()).add(tx);
                    }
                } else if (tx.getPayoutStatus() == MarketplacePayoutStatus.PAID_OUT) {
                    paidOut += tx.getTechnicianNetAmount();
                }
            }
        }

        List<TechnicianPendingPayoutDTO> pendingTechnicians = new ArrayList<>();
        for (Map.Entry<Long, List<MarketplaceTransaction>> entry : readyByTech.entrySet()) {
            TechnicianProfile profile = entry.getValue().get(0).getTechnicianProfile();
            double sum = entry.getValue().stream().mapToDouble(MarketplaceTransaction::getTechnicianNetAmount).sum();
            pendingTechnicians.add(TechnicianPendingPayoutDTO.builder()
                    .technicianProfileId(profile.getId())
                    .technicianName(profile.getUser() != null ? profile.getUser().getFullName() : ("#" + profile.getId()))
                    .technicianEmail(profile.getUser() != null ? profile.getUser().getEmail() : null)
                    .readyCount(entry.getValue().size())
                    .pendingAmount(round2(sum))
                    .currency(entry.getValue().get(0).getCurrency())
                    .build());
        }

        return MarketplaceFinanceSummaryDTO.builder()
                .grossVolume(round2(gross))
                .platformCommissionTotal(round2(commission))
                .pendingPayoutsTotal(round2(pendingPayouts))
                .paidOutTotal(round2(paidOut))
                .transactionCount(txs.size())
                .currency(currency)
                .transactions(txs.stream().map(this::toTxDto).collect(Collectors.toList()))
                .pendingTechnicians(pendingTechnicians)
                .payouts(payouts.stream().map(this::toPayoutDto).collect(Collectors.toList()))
                .build();
    }

    @Transactional
    public TechnicianPayoutDTO createPayout(TechnicianPayoutCreateDTO dto, User admin) {
        checkFinanceWrite(admin);
        Long companyId = admin.getCompany().getId();
        TechnicianProfile profile = technicianProfileRepository
                .findByIdAndCompany_Id(dto.getTechnicianProfileId(), companyId)
                .orElseThrow(() -> new CustomException("Technician profile not found", HttpStatus.NOT_FOUND));

        List<MarketplaceTransaction> readyTxs = transactionRepository
                .findByCompany_IdAndTechnicianProfile_IdAndPayoutStatus(companyId, profile.getId(), MarketplacePayoutStatus.READY_FOR_PAYOUT);

        if (dto.getTransactionIds() != null && !dto.getTransactionIds().isEmpty()) {
            Set<Long> allowedIds = new HashSet<>(dto.getTransactionIds());
            readyTxs = readyTxs.stream().filter(t -> allowedIds.contains(t.getId())).collect(Collectors.toList());
        }

        if (readyTxs.isEmpty()) {
            throw new CustomException("No transactions ready for payout for this technician", HttpStatus.BAD_REQUEST);
        }

        double total = round2(readyTxs.stream().mapToDouble(MarketplaceTransaction::getTechnicianNetAmount).sum());
        String currency = readyTxs.get(0).getCurrency();

        TechnicianPayout payout = new TechnicianPayout();
        payout.setCompany(admin.getCompany());
        payout.setPayoutNumber("PAY-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase(Locale.ROOT));
        payout.setTechnicianProfile(profile);
        payout.setTotalAmount(total);
        payout.setCurrency(currency);
        payout.setStatus(TechnicianPayoutStatus.PROCESSED);
        payout.setReferenceNumber(dto.getReferenceNumber() != null && !dto.getReferenceNumber().isBlank()
                ? dto.getReferenceNumber().trim()
                : "ACH-" + System.currentTimeMillis());
        payout.setProcessedAt(new Date());

        TechnicianPayout savedPayout = payoutRepository.save(payout);
        for (MarketplaceTransaction tx : readyTxs) {
            tx.setPayoutStatus(MarketplacePayoutStatus.PAID_OUT);
            tx.setPayout(savedPayout);
        }
        transactionRepository.saveAll(readyTxs);

        return toPayoutDto(savedPayout);
    }

    private double resolveGrossAmount(MarketplaceCheckoutRequestDTO dto, WorkOrder workOrder,
                                      CustomerInvoice invoice, TechnicianProfile techProfile) {
        if (dto != null && dto.getAmount() != null && dto.getAmount() > 0) {
            return dto.getAmount();
        }
        if (invoice != null && invoice.getTotalAmount() > 0) {
            return invoice.getTotalAmount();
        }
        if (workOrder.getTotalBillableAmount() > 0) {
            return workOrder.getTotalBillableAmount();
        }
        if (workOrder.getEstimatedAmount() != null && workOrder.getEstimatedAmount() > 0) {
            return workOrder.getEstimatedAmount();
        }
        if (techProfile != null && techProfile.getHourlyRate() > 0) {
            double hours = workOrder.getEstimatedDuration() > 0 ? workOrder.getEstimatedDuration() : 1.0;
            return techProfile.getHourlyRate() * hours;
        }
        return DEFAULT_CHECKOUT_FALLBACK_AMOUNT;
    }

    private String buildProviderIntentId(PaymentProvider provider, IntegrationConfig config,
                                         MarketplaceCheckoutRequestDTO dto) {
        String envPrefix = (config != null && config.getPaymentEnvironment() == PaymentEnvironment.PRODUCTION) ? "live" : "sandbox";
        if (dto != null && dto.getPaymentMethodToken() != null && !dto.getPaymentMethodToken().isBlank()) {
            return provider.name().toLowerCase(Locale.ROOT) + "_" + envPrefix + "_" + dto.getPaymentMethodToken().trim();
        }
        return "pi_" + provider.name().toLowerCase(Locale.ROOT) + "_" + envPrefix + "_"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
    }

    private void verifyPortalCustomerOwnsWorkOrder(User portalUser, WorkOrder wo) {
        if (portalUser.getCustomer() == null) {
            throw new CustomException("Customer profile is not linked", HttpStatus.FORBIDDEN);
        }
        Long customerId = portalUser.getCustomer().getId();
        boolean matchesCustomer = wo.getCustomers() != null && wo.getCustomers().stream().anyMatch(c -> customerId.equals(c.getId()));
        boolean createdBySameUser = wo.getCreatedBy() != null && Objects.equals(wo.getCreatedBy(), portalUser.getId());
        boolean viaLocation = wo.getLocation() != null && portalUser.getCustomer().getLocations() != null
                && portalUser.getCustomer().getLocations().stream().anyMatch(l -> Objects.equals(l.getId(), wo.getLocation().getId()));
        if (!matchesCustomer && !createdBySameUser && !viaLocation) {
            throw new CustomException("Access denied to this work order", HttpStatus.FORBIDDEN);
        }
    }

    private void checkFinanceRead(User user) {
        if (user == null || user.getRole() == null
                || (!user.getRole().getViewPermissions().contains(PermissionEntity.ANALYTICS)
                && !user.getRole().getViewPermissions().contains(PermissionEntity.SETTINGS))) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
    }

    private void checkFinanceWrite(User user) {
        if (user == null || user.getRole() == null
                || (!user.getRole().getCreatePermissions().contains(PermissionEntity.SETTINGS)
                && !user.getRole().getViewPermissions().contains(PermissionEntity.ANALYTICS))) {
            throw new CustomException("Access denied", HttpStatus.FORBIDDEN);
        }
    }

    private MarketplaceTransactionDTO toTxDto(MarketplaceTransaction tx) {
        User techUser = tx.getTechnicianProfile() != null ? tx.getTechnicianProfile().getUser() : null;
        return MarketplaceTransactionDTO.builder()
                .id(tx.getId())
                .transactionCode(tx.getTransactionCode())
                .workOrderId(tx.getWorkOrder() != null ? tx.getWorkOrder().getId() : null)
                .workOrderCustomId(tx.getWorkOrder() != null ? tx.getWorkOrder().getCustomId() : null)
                .workOrderTitle(tx.getWorkOrder() != null ? tx.getWorkOrder().getTitle() : null)
                .customerInvoiceId(tx.getCustomerInvoice() != null ? tx.getCustomerInvoice().getId() : null)
                .customerInvoiceNumber(tx.getCustomerInvoice() != null ? tx.getCustomerInvoice().getInvoiceNumber() : null)
                .clientUserId(tx.getClientUser() != null ? tx.getClientUser().getId() : null)
                .clientName(tx.getClientUser() != null ? tx.getClientUser().getFullName() : null)
                .technicianProfileId(tx.getTechnicianProfile() != null ? tx.getTechnicianProfile().getId() : null)
                .technicianName(techUser != null ? techUser.getFullName() : null)
                .payoutId(tx.getPayout() != null ? tx.getPayout().getId() : null)
                .grossAmount(tx.getGrossAmount())
                .platformCommissionPercent(tx.getPlatformCommissionPercent())
                .platformCommissionAmount(tx.getPlatformCommissionAmount())
                .technicianNetAmount(tx.getTechnicianNetAmount())
                .currency(tx.getCurrency())
                .paymentProvider(tx.getPaymentProvider())
                .providerPaymentIntentId(tx.getProviderPaymentIntentId())
                .paymentStatus(tx.getPaymentStatus())
                .payoutStatus(tx.getPayoutStatus())
                .createdAt(tx.getCreatedAt())
                .paidAt(tx.getPaidAt())
                .build();
    }

    private TechnicianPayoutDTO toPayoutDto(TechnicianPayout payout) {
        TechnicianProfile p = payout.getTechnicianProfile();
        User techUser = p != null ? p.getUser() : null;
        return TechnicianPayoutDTO.builder()
                .id(payout.getId())
                .payoutNumber(payout.getPayoutNumber())
                .technicianProfileId(p != null ? p.getId() : null)
                .technicianName(techUser != null ? techUser.getFullName() : null)
                .technicianEmail(techUser != null ? techUser.getEmail() : null)
                .totalAmount(payout.getTotalAmount())
                .currency(payout.getCurrency())
                .status(payout.getStatus())
                .referenceNumber(payout.getReferenceNumber())
                .processedAt(payout.getProcessedAt())
                .createdAt(payout.getCreatedAt())
                .build();
    }

    public static double round2(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
}
