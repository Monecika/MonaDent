package com.monadent.infrastructure.persistence;

import com.monadent.domain.models.entity.TreatmentPlanItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TreatmentPlanItemJpaRepository extends JpaRepository<TreatmentPlanItem, UUID> {
    List<TreatmentPlanItem> findAllByPatientIdOrderByCreatedAtDesc(UUID patientId);

    Optional<TreatmentPlanItem> findByIdAndPatientId(UUID id, UUID patientId);
}
