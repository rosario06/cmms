package com.grash.repository;

import com.grash.model.ApprovalRequest;
import com.grash.model.enums.ApprovalEntityType;
import com.grash.model.enums.ApprovalStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, Long> {
    List<ApprovalRequest> findByCompany_IdOrderByCreatedAtDesc(Long companyId);

    List<ApprovalRequest> findByCompany_IdAndStatusOrderByCreatedAtDesc(Long companyId, ApprovalStatus status);

    List<ApprovalRequest> findByCompany_IdAndCustomer_IdOrderByCreatedAtDesc(Long companyId, Long customerId);

    Optional<ApprovalRequest> findFirstByEntityTypeAndEntityIdOrderByCreatedAtDesc(ApprovalEntityType entityType, Long entityId);

    boolean existsByEntityTypeAndEntityIdAndStatus(ApprovalEntityType entityType, Long entityId, ApprovalStatus status);

    Optional<ApprovalRequest> findByIdAndCompany_Id(Long id, Long companyId);
}
