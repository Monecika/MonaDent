package com.monadent.infrastructure.persistence;

import com.monadent.domain.models.entity.VisitToothAssessment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VisitToothAssessmentJpaRepository extends JpaRepository<VisitToothAssessment, UUID> {
    List<VisitToothAssessment> findAllByVisitIdOrderByToothNumber(UUID visitId);

    Optional<VisitToothAssessment> findByVisitIdAndToothNumber(UUID visitId, Integer toothNumber);
}
