package com.grash.repository;

import com.grash.model.ApprovalRule;
import com.grash.model.enums.ApprovalEntityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApprovalRuleRepository extends JpaRepository<ApprovalRule, Long> {
    List<ApprovalRule> findByCompany_IdOrderByIdDesc(Long companyId);

    List<ApprovalRule> findByCompany_IdAndEntityTypeAndActiveTrue(Long companyId, ApprovalEntityType entityType);

    Optional<ApprovalRule> findByIdAndCompany_Id(Long id, Long companyId);
}
