package com.monadent.infrastructure.persistence;

import com.monadent.domain.models.entity.VisitDiagnosis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface VisitDiagnosisJpaRepository extends JpaRepository<VisitDiagnosis, UUID> {
    List<VisitDiagnosis> findAllByVisitIdOrderByDiagnosedAtDesc(UUID visitId);

    List<VisitDiagnosis> findAllByResolvedInVisitIdOrderByResolvedAtDesc(UUID visitId);

    List<VisitDiagnosis> findAllByVisitIdInAndClinicalStatusOrderByDiagnosedAtDesc(List<UUID> visitIds, String clinicalStatus);

    List<VisitDiagnosis> findAllByVisitIdIsNullAndPatientToothIdInAndClinicalStatusOrderByDiagnosedAtDesc(
            List<UUID> patientToothIds, String clinicalStatus);

    List<VisitDiagnosis> findAllByPatientToothIdAndClinicalStatus(UUID patientToothId, String clinicalStatus);

    boolean existsByPatientToothIdAndToothConditionAndClinicalStatusAndIdNot(
            UUID patientToothId, com.monadent.domain.enums.ToothCondition toothCondition, String clinicalStatus, UUID id);
}
