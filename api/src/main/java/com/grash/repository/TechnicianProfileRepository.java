package com.grash.repository;

import com.grash.model.TechnicianProfile;
import com.grash.model.enums.TechnicianAvailability;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TechnicianProfileRepository extends JpaRepository<TechnicianProfile, Long> {
    List<TechnicianProfile> findByCompany_Id(Long companyId);

    List<TechnicianProfile> findByCompany_IdAndAvailabilityStatus(Long companyId, TechnicianAvailability status);

    Optional<TechnicianProfile> findByUser_Id(Long userId);

    Optional<TechnicianProfile> findByIdAndCompany_Id(Long id, Long companyId);
}
