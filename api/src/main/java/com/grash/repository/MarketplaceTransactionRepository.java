package com.grash.repository;

import com.grash.model.MarketplaceTransaction;
import com.grash.model.enums.MarketplacePaymentStatus;
import com.grash.model.enums.MarketplacePayoutStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MarketplaceTransactionRepository extends JpaRepository<MarketplaceTransaction, Long> {
    List<MarketplaceTransaction> findByCompany_IdOrderByCreatedAtDesc(Long companyId);

    List<MarketplaceTransaction> findByCompany_IdAndTechnicianProfile_IdAndPayoutStatus(
            Long companyId, Long technicianProfileId, MarketplacePayoutStatus payoutStatus);

    Optional<MarketplaceTransaction> findFirstByWorkOrder_IdAndPaymentStatusOrderByPaidAtDesc(
            Long workOrderId, MarketplacePaymentStatus paymentStatus);

    List<MarketplaceTransaction> findByCompany_IdAndPayoutStatus(Long companyId, MarketplacePayoutStatus payoutStatus);
}
