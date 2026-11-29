package com.grash.repository;

import com.grash.model.AutomationWorkflow;
import com.grash.model.enums.AutomationTriggerEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AutomationWorkflowRepository extends JpaRepository<AutomationWorkflow, Long> {
    List<AutomationWorkflow> findByCompany_IdOrderByIdDesc(Long companyId);

    List<AutomationWorkflow> findByCompany_IdAndTriggerEventAndActiveTrue(Long companyId, AutomationTriggerEvent triggerEvent);

    Optional<AutomationWorkflow> findByIdAndCompany_Id(Long id, Long companyId);
}
