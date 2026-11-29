package com.grash.repository;

import com.grash.model.TechnicianPayout;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TechnicianPayoutRepository extends JpaRepository<TechnicianPayout, Long> {
    List<TechnicianPayout> findByCompany_IdOrderByCreatedAtDesc(Long companyId);
}
