package com.grash.repository;

import com.grash.model.ApprovalDecision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApprovalDecisionRepository extends JpaRepository<ApprovalDecision, Long> {
    List<ApprovalDecision> findByApprovalRequest_IdOrderByLevelOrderAscDecidedAtAsc(Long approvalRequestId);
}
