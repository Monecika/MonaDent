package com.monadent.infrastructure.persistence;

import com.monadent.domain.models.entity.VisitProcedure;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface VisitProcedureJpaRepository extends JpaRepository<VisitProcedure, UUID> {
    List<VisitProcedure> findAllByVisitIdOrderByPerformedAtDesc(UUID visitId);
}
