package com.grash.repository;

import com.grash.model.AutomationExecutionLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutomationExecutionLogRepository extends JpaRepository<AutomationExecutionLog, Long> {
    Page<AutomationExecutionLog> findByCompany_IdOrderByExecutedAtDesc(Long companyId, Pageable pageable);

    Page<AutomationExecutionLog> findByCompany_IdAndWorkflow_IdOrderByExecutedAtDesc(Long companyId, Long workflowId, Pageable pageable);
}
