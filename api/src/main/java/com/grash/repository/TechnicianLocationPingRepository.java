package com.grash.repository;

import com.grash.model.TechnicianLocationPing;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TechnicianLocationPingRepository extends JpaRepository<TechnicianLocationPing, Long> {
    List<TechnicianLocationPing> findTop30ByWorkOrder_IdOrderByRecordedAtDesc(Long workOrderId);

    Optional<TechnicianLocationPing> findFirstByWorkOrder_IdOrderByRecordedAtDesc(Long workOrderId);
}
