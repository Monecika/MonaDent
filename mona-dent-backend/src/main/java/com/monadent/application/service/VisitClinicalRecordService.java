package com.monadent.application.service;

import com.monadent.application.port.VisitClinicalRecordManagement;
import com.monadent.application.security.AuthenticatedUserProvider;
import com.monadent.contracts.visits.CreateVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateVisitProcedureRequest;
import com.monadent.contracts.visits.VisitDiagnosisResponse;
import com.monadent.contracts.visits.VisitProcedureResponse;
import com.monadent.contracts.visits.ResolveVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateTreatmentPlanItemRequest;
import com.monadent.contracts.visits.TreatmentPlanItemResponse;
import com.monadent.contracts.visits.TreatmentPlanStatus;
import com.monadent.contracts.visits.CreateVisitToothAssessmentRequest;
import com.monadent.contracts.visits.VisitToothAssessmentResponse;
import com.monadent.domain.enums.ToothType;
import com.monadent.domain.enums.ToothCondition;
import com.monadent.domain.enums.ToothRestoration;
import com.monadent.domain.enums.ToothFinding;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import com.monadent.domain.models.entity.PatientTooth;
import com.monadent.domain.models.entity.User;
import com.monadent.domain.models.entity.Visit;
import com.monadent.domain.models.entity.VisitDiagnosis;
import com.monadent.domain.models.entity.VisitProcedure;
import com.monadent.domain.models.entity.TreatmentPlanItem;
import com.monadent.domain.models.entity.ToothHistory;
import com.monadent.domain.models.entity.VisitToothAssessment;
import com.monadent.domain.rules.ToothClinicalRules;
import com.monadent.infrastructure.persistence.PatientToothJpaRepository;
import com.monadent.infrastructure.persistence.UserJpaRepository;
import com.monadent.infrastructure.persistence.ToothHistoryJpaRepository;
import com.monadent.infrastructure.persistence.VisitDiagnosisJpaRepository;
import com.monadent.infrastructure.persistence.VisitJpaRepository;
import com.monadent.infrastructure.persistence.VisitProcedureJpaRepository;
import com.monadent.infrastructure.persistence.TreatmentPlanItemJpaRepository;
import com.monadent.infrastructure.persistence.VisitToothAssessmentJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class VisitClinicalRecordService implements VisitClinicalRecordManagement {
    private final VisitJpaRepository visitJpaRepository;
    private final VisitDiagnosisJpaRepository visitDiagnosisJpaRepository;
    private final VisitProcedureJpaRepository visitProcedureJpaRepository;
    private final TreatmentPlanItemJpaRepository treatmentPlanItemJpaRepository;
    private final VisitToothAssessmentJpaRepository visitToothAssessmentJpaRepository;
    private final PatientToothJpaRepository patientToothJpaRepository;
    private final ToothHistoryJpaRepository toothHistoryJpaRepository;
    private final UserJpaRepository userJpaRepository;
    private final AuthenticatedUserProvider authenticatedUserProvider;

    @Override
    @Transactional(readOnly = true)
    public List<VisitDiagnosisResponse> getDiagnoses(UUID visitId) {
        Visit visit = requireAccessibleVisit(visitId);
        List<VisitDiagnosis> diagnoses = new java.util.ArrayList<>(java.util.stream.Stream.concat(
                        visitDiagnosisJpaRepository.findAllByVisitIdOrderByDiagnosedAtDesc(visitId).stream(),
                        visitDiagnosisJpaRepository.findAllByResolvedInVisitIdOrderByResolvedAtDesc(visitId).stream())
                .distinct()
                .sorted(java.util.Comparator.comparing(VisitDiagnosis::getDiagnosedAt).reversed())
                .toList());
        List<UUID> patientToothIds = patientToothJpaRepository
                .findAllByPatientIdAndCurrentTrueOrderByToothNumber(visit.getPatientId()).stream()
                .map(PatientTooth::getId)
                .toList();
        if (!patientToothIds.isEmpty()) {
            diagnoses.addAll(visitDiagnosisJpaRepository
                    .findAllByVisitIdIsNullAndPatientToothIdInAndClinicalStatusOrderByDiagnosedAtDesc(patientToothIds, "ACTIVE"));
        }
        diagnoses = diagnoses.stream()
                .distinct()
                .sorted(java.util.Comparator.comparing(VisitDiagnosis::getDiagnosedAt).reversed())
                .toList();
        Map<UUID, User> users = loadUsers(diagnoses.stream()
                .flatMap(diagnosis -> java.util.stream.Stream.of(diagnosis.getDiagnosedBy(), diagnosis.getRecordedBy(), diagnosis.getResolvedBy()))
                .toList());
        return diagnoses.stream()
                .map(diagnosis -> toDiagnosisResponse(diagnosis, users))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<VisitDiagnosisResponse> getActiveDiagnoses(UUID patientId) {
        List<UUID> accessibleVisitIds = visitJpaRepository.findAllByPatientId(patientId).stream()
                .filter(visit -> canAccessVisit(visit.getId()))
                .map(Visit::getId)
                .toList();
        List<UUID> patientToothIds = patientToothJpaRepository
                .findAllByPatientIdAndCurrentTrueOrderByToothNumber(patientId).stream()
                .map(PatientTooth::getId)
                .toList();
        List<VisitDiagnosis> diagnoses = new java.util.ArrayList<>();
        if (!accessibleVisitIds.isEmpty()) {
            diagnoses.addAll(visitDiagnosisJpaRepository
                    .findAllByVisitIdInAndClinicalStatusOrderByDiagnosedAtDesc(accessibleVisitIds, "ACTIVE"));
        }
        if (!patientToothIds.isEmpty()) {
            diagnoses.addAll(visitDiagnosisJpaRepository
                    .findAllByVisitIdIsNullAndPatientToothIdInAndClinicalStatusOrderByDiagnosedAtDesc(patientToothIds, "ACTIVE"));
        }
        diagnoses = diagnoses.stream().distinct()
                .sorted(java.util.Comparator.comparing(VisitDiagnosis::getDiagnosedAt).reversed())
                .toList();
        Map<UUID, User> users = loadUsers(diagnoses.stream()
                .flatMap(diagnosis -> java.util.stream.Stream.of(diagnosis.getDiagnosedBy(), diagnosis.getRecordedBy()))
                .toList());
        return diagnoses.stream().map(diagnosis -> toDiagnosisResponse(diagnosis, users)).toList();
    }

    @Override
    public VisitDiagnosisResponse addDiagnosis(UUID visitId, CreateVisitDiagnosisRequest request) {
        Visit visit = requireAccessibleVisit(visitId);
        UUID actorId = authenticatedUserProvider.requireUserDetails().getId();
        PatientTooth tooth = resolveTooth(visit, request.getPatientToothId(), request.getToothNumber());
        UUID clinicianId = resolveClinician(visit, request.getDiagnosedBy());

        VisitDiagnosis diagnosis = new VisitDiagnosis();
        diagnosis.setVisitId(visitId);
        diagnosis.setPatientToothId(tooth == null ? null : tooth.getId());
        diagnosis.setToothNumber(tooth == null ? request.getToothNumber() : tooth.getToothNumber());
        diagnosis.setDiagnosisName(request.getDiagnosisName().trim());
        diagnosis.setDiagnosisCode(blankToNull(request.getDiagnosisCode()));
        diagnosis.setToothCondition(request.getToothCondition() == null
                ? null
                : ToothCondition.valueOf(request.getToothCondition().name()));
        diagnosis.setCodeSystem(blankToNull(request.getCodeSystem()));
        diagnosis.setDiagnosisCategory(blankToNull(request.getDiagnosisCategory()));
        diagnosis.setClassificationSystem(blankToNull(request.getClassificationSystem()));
        diagnosis.setClassification(blankToNull(request.getClassification()));
        diagnosis.setAffectedArea(blankToNull(request.getAffectedArea()));
        diagnosis.setNotes(blankToNull(request.getNotes()));
        diagnosis.setDiagnosedBy(clinicianId);
        diagnosis.setRecordedBy(actorId);
        diagnosis.setDiagnosedAt(request.getDiagnosedAt());

        VisitDiagnosis savedDiagnosis = visitDiagnosisJpaRepository.save(diagnosis);
        if (tooth != null && savedDiagnosis.getToothCondition() != null) {
            applyToothCondition(visit, tooth, savedDiagnosis.getToothCondition(), actorId, clinicianId, savedDiagnosis.getDiagnosisName());
        }
        return toDiagnosisResponse(savedDiagnosis, loadUsers(List.of(clinicianId, actorId)));
    }

    @Override
    public VisitDiagnosisResponse resolveDiagnosis(UUID visitId, UUID diagnosisId, ResolveVisitDiagnosisRequest request) {
        VisitDiagnosis diagnosis = visitDiagnosisJpaRepository.findById(diagnosisId)
                .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
        Visit resolutionVisit = requireAccessibleVisit(visitId);
        boolean samePatient;
        if (diagnosis.getVisitId() != null) {
            Visit diagnosisVisit = requireAccessibleVisit(diagnosis.getVisitId());
            samePatient = resolutionVisit.getPatientId().equals(diagnosisVisit.getPatientId());
        } else {
            PatientTooth diagnosisTooth = diagnosis.getPatientToothId() == null
                    ? null
                    : patientToothJpaRepository.findById(diagnosis.getPatientToothId()).orElse(null);
            samePatient = diagnosisTooth != null && resolutionVisit.getPatientId().equals(diagnosisTooth.getPatientId());
        }
        if (!samePatient) {
            throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.ACCESS_DENIED);
        }
        UUID actorId = authenticatedUserProvider.requireUserDetails().getId();
        if ("RESOLVED".equals(diagnosis.getClinicalStatus())) {
            return toDiagnosisResponse(diagnosis, loadUsers(java.util.Arrays.asList(diagnosis.getDiagnosedBy(), diagnosis.getRecordedBy(), diagnosis.getResolvedBy())));
        }
        diagnosis.setClinicalStatus("RESOLVED");
        diagnosis.setResolvedAt(request.getResolvedAt() == null ? java.time.OffsetDateTime.now() : request.getResolvedAt());
        diagnosis.setResolvedBy(actorId);
        diagnosis.setResolvedInVisitId(visitId);
        VisitDiagnosis saved = visitDiagnosisJpaRepository.save(diagnosis);
        if (saved.getPatientToothId() != null && saved.getToothCondition() != null
                && !visitDiagnosisJpaRepository.existsByPatientToothIdAndToothConditionAndClinicalStatusAndIdNot(
                saved.getPatientToothId(), saved.getToothCondition(), "ACTIVE", saved.getId())) {
            removeResolvedConditionFromTooth(resolutionVisit, saved, actorId);
        }
        return toDiagnosisResponse(saved, loadUsers(java.util.Arrays.asList(saved.getDiagnosedBy(), saved.getRecordedBy(), actorId)));
    }

    @Override
    @Transactional(readOnly = true)
    public List<VisitToothAssessmentResponse> getToothAssessments(UUID visitId) {
        requireAccessibleVisit(visitId);
        List<VisitToothAssessment> assessments = visitToothAssessmentJpaRepository.findAllByVisitIdOrderByToothNumber(visitId);
        Map<UUID, User> users = loadUsers(assessments.stream()
                .flatMap(item -> java.util.stream.Stream.of(item.getAssessedBy(), item.getRecordedBy()))
                .toList());
        return assessments.stream().map(item -> toToothAssessmentResponse(item, users)).toList();
    }

    @Override
    public VisitToothAssessmentResponse saveToothAssessment(UUID visitId, CreateVisitToothAssessmentRequest request) {
        Visit visit = requireAccessibleVisit(visitId);
        PatientTooth tooth = resolveTooth(visit, null, request.getToothNumber());
        if (tooth == null) {
            throw new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.PATIENT_TOOTH_NOT_FOUND);
        }
        UUID actorId = authenticatedUserProvider.requireUserDetails().getId();
        UUID clinicianId = resolveClinician(visit, request.getAssessedBy());
        VisitToothAssessment assessment = visitToothAssessmentJpaRepository
                .findByVisitIdAndToothNumber(visitId, tooth.getToothNumber())
                .orElseGet(VisitToothAssessment::new);
        assessment.setVisitId(visitId);
        assessment.setPatientToothId(tooth.getId());
        assessment.setToothNumber(tooth.getToothNumber());
        assessment.setResult("NO_NEW_FINDING");
        assessment.setNotes(blankToNull(request.getNotes()));
        assessment.setAssessedBy(clinicianId);
        assessment.setRecordedBy(actorId);
        assessment.setAssessedAt(request.getAssessedAt());
        VisitToothAssessment saved = visitToothAssessmentJpaRepository.save(assessment);
        return toToothAssessmentResponse(saved, loadUsers(List.of(clinicianId, actorId)));
    }

    private void removeResolvedConditionFromTooth(Visit visit, VisitDiagnosis diagnosis, UUID actorId) {
        PatientTooth tooth = patientToothJpaRepository.findById(diagnosis.getPatientToothId()).orElse(null);
        if (tooth == null || !tooth.getConditions().contains(diagnosis.getToothCondition())) return;
        List<ToothCondition> oldConditions = List.copyOf(tooth.getConditions());
        List<ToothRestoration> restorations = List.copyOf(tooth.getRestorations());
        Integer oldMobilityGrade = tooth.getMobilityGrade();
        List<ToothCondition> updated = new java.util.ArrayList<>(oldConditions);
        updated.remove(diagnosis.getToothCondition());
        if (updated.isEmpty()) updated.add(ToothCondition.NOT_ASSESSED);
        updated = ToothClinicalRules.normalizeConditions(updated);
        List<ToothFinding> oldFindings = List.copyOf(tooth.getFindings());
        tooth.setConditions(updated);
        tooth.setFindings(ToothClinicalRules.toLegacyFindings(updated, restorations));
        tooth.setUpdatedBy(actorId);
        PatientTooth savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        saveVisitToothHistory(visit, savedTooth, oldFindings, oldConditions, restorations,
                oldMobilityGrade, actorId, diagnosis.getDiagnosedBy(), "VISIT_DIAGNOSIS_RESOLVED",
                "Diagnosticul «%s» a fost marcat ca rezolvat.".formatted(diagnosis.getDiagnosisName()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<VisitProcedureResponse> getProcedures(UUID visitId) {
        requireAccessibleVisit(visitId);
        List<VisitProcedure> procedures = visitProcedureJpaRepository.findAllByVisitIdOrderByPerformedAtDesc(visitId);
        Map<UUID, User> users = loadUsers(procedures.stream()
                .flatMap(procedure -> java.util.stream.Stream.of(procedure.getPerformedBy(), procedure.getRecordedBy()))
                .toList());
        return procedures.stream()
                .map(procedure -> toProcedureResponse(procedure, users))
                .toList();
    }

    @Override
    public VisitProcedureResponse addProcedure(UUID visitId, CreateVisitProcedureRequest request) {
        Visit visit = requireAccessibleVisit(visitId);
        UUID actorId = authenticatedUserProvider.requireUserDetails().getId();
        PatientTooth tooth = resolveTooth(visit, request.getPatientToothId(), request.getToothNumber());
        UUID clinicianId = resolveClinician(visit, request.getPerformedBy());

        VisitProcedure procedure = new VisitProcedure();
        procedure.setVisitId(visitId);
        procedure.setPatientToothId(tooth == null ? null : tooth.getId());
        procedure.setToothNumber(tooth == null ? request.getToothNumber() : tooth.getToothNumber());
        procedure.setDiagnosisId(request.getDiagnosisId());
        procedure.setTreatmentPlanItemId(request.getTreatmentPlanItemId());
        validateProcedureLinks(visit, tooth, request.getDiagnosisId(), request.getTreatmentPlanItemId());
        procedure.setProcedureName(request.getProcedureName().trim());
        procedure.setProcedureCode(blankToNull(request.getProcedureCode()));
        procedure.setResultingRestoration(request.getResultingRestoration() == null
                ? null
                : ToothRestoration.valueOf(request.getResultingRestoration().name()));
        procedure.setCodeSystem(blankToNull(request.getCodeSystem()));
        procedure.setAffectedArea(blankToNull(request.getAffectedArea()));
        procedure.setMaterials(blankToNull(request.getMaterials()));
        procedure.setOutcome(blankToNull(request.getOutcome()));
        procedure.setNotes(blankToNull(request.getNotes()));
        procedure.setPerformedBy(clinicianId);
        procedure.setRecordedBy(actorId);
        procedure.setPerformedAt(request.getPerformedAt());

        VisitProcedure savedProcedure = visitProcedureJpaRepository.save(procedure);
        if (request.getDiagnosisId() != null && savedProcedure.getResultingRestoration() != null) {
            VisitDiagnosis linkedDiagnosis = visitDiagnosisJpaRepository.findById(request.getDiagnosisId()).orElseThrow();
            if ("ACTIVE".equals(linkedDiagnosis.getClinicalStatus())) {
                resolveDiagnosisForProcedure(visit, linkedDiagnosis, actorId);
            }
        }
        if (tooth != null && savedProcedure.getResultingRestoration() == ToothRestoration.IMPLANT) {
            visitDiagnosisJpaRepository.findAllByPatientToothIdAndClinicalStatus(tooth.getId(), "ACTIVE")
                    .forEach(diagnosis -> resolveDiagnosisForProcedure(visit, diagnosis, actorId));
            clearConditionsForImplant(visit, tooth, actorId, clinicianId);
        }
        if (request.getTreatmentPlanItemId() != null) {
            TreatmentPlanItem planItem = treatmentPlanItemJpaRepository.findById(request.getTreatmentPlanItemId()).orElseThrow();
            planItem.setStatus("COMPLETED");
            planItem.setUpdatedBy(actorId);
            treatmentPlanItemJpaRepository.save(planItem);
        }
        if (tooth != null && savedProcedure.getResultingRestoration() != null) {
            applyToothRestoration(visit, tooth, savedProcedure.getResultingRestoration(), actorId, clinicianId, savedProcedure.getProcedureName());
        }
        return toProcedureResponse(savedProcedure, loadUsers(List.of(clinicianId, actorId)));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TreatmentPlanItemResponse> getTreatmentPlan(UUID patientId) {
        List<TreatmentPlanItem> accessibleItems = treatmentPlanItemJpaRepository
                .findAllByPatientIdOrderByCreatedAtDesc(patientId).stream()
                .filter(item -> canAccessVisit(item.getSourceVisitId()))
                .toList();
        Map<UUID, User> users = loadUsers(accessibleItems.stream()
                .flatMap(item -> java.util.stream.Stream.of(item.getCreatedBy(), item.getUpdatedBy())).toList());
        return accessibleItems.stream().map(item -> toTreatmentPlanResponse(item, users)).toList();
    }

    @Override
    public TreatmentPlanItemResponse addTreatmentPlanItem(UUID visitId, CreateTreatmentPlanItemRequest request) {
        Visit visit = requireAccessibleVisit(visitId);
        UUID actorId = authenticatedUserProvider.requireUserDetails().getId();
        PatientTooth tooth = resolveTooth(visit, null, request.getToothNumber());
        if (request.getDiagnosisId() != null) {
            VisitDiagnosis diagnosis = visitDiagnosisJpaRepository.findById(request.getDiagnosisId())
                    .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
            Visit diagnosisVisit = requireAccessibleVisit(diagnosis.getVisitId());
            if (!visit.getPatientId().equals(diagnosisVisit.getPatientId())
                    || (request.getToothNumber() != null && diagnosis.getToothNumber() != null
                    && !request.getToothNumber().equals(diagnosis.getToothNumber()))) {
                throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.ACCESS_DENIED);
            }
        }
        TreatmentPlanItem item = new TreatmentPlanItem();
        item.setPatientId(visit.getPatientId());
        item.setSourceVisitId(visitId);
        item.setDiagnosisId(request.getDiagnosisId());
        item.setPatientToothId(tooth == null ? null : tooth.getId());
        item.setToothNumber(tooth == null ? request.getToothNumber() : tooth.getToothNumber());
        item.setName(request.getName().trim());
        item.setCategory(blankToNull(request.getCategory()));
        item.setAffectedArea(blankToNull(request.getAffectedArea()));
        item.setPriority(request.getPriority() == null ? "NORMAL" : request.getPriority().name());
        item.setStatus(request.getStatus() == null ? "PROPOSED" : request.getStatus().name());
        item.setPlannedFor(request.getPlannedFor());
        item.setNotes(blankToNull(request.getNotes()));
        item.setCreatedBy(actorId);
        item.setUpdatedBy(actorId);
        TreatmentPlanItem saved = treatmentPlanItemJpaRepository.save(item);
        return toTreatmentPlanResponse(saved, loadUsers(List.of(actorId)));
    }

    @Override
    public TreatmentPlanItemResponse updateTreatmentPlanStatus(UUID itemId, TreatmentPlanStatus status) {
        TreatmentPlanItem item = treatmentPlanItemJpaRepository.findById(itemId)
                .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
        requireAccessibleVisit(item.getSourceVisitId());
        item.setStatus(status.getValue());
        item.setUpdatedBy(authenticatedUserProvider.requireUserDetails().getId());
        TreatmentPlanItem saved = treatmentPlanItemJpaRepository.save(item);
        return toTreatmentPlanResponse(saved, loadUsers(List.of(saved.getCreatedBy(), saved.getUpdatedBy())));
    }

    private void validateProcedureLinks(Visit visit, PatientTooth tooth, UUID diagnosisId, UUID planItemId) {
        if (diagnosisId != null) {
            VisitDiagnosis diagnosis = visitDiagnosisJpaRepository.findById(diagnosisId)
                    .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
            UUID diagnosisPatientId;
            if (diagnosis.getVisitId() != null) {
                Visit diagnosisVisit = requireAccessibleVisit(diagnosis.getVisitId());
                diagnosisPatientId = diagnosisVisit.getPatientId();
            } else {
                PatientTooth diagnosisTooth = diagnosis.getPatientToothId() == null ? null
                        : patientToothJpaRepository.findById(diagnosis.getPatientToothId()).orElse(null);
                diagnosisPatientId = diagnosisTooth == null ? null : diagnosisTooth.getPatientId();
            }
            if (!visit.getPatientId().equals(diagnosisPatientId)
                    || (tooth != null && diagnosis.getPatientToothId() != null && !tooth.getId().equals(diagnosis.getPatientToothId()))
                    || (tooth != null && diagnosis.getToothNumber() != null && tooth.getToothNumber() != diagnosis.getToothNumber())) {
                throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.ACCESS_DENIED);
            }
        }
        if (planItemId != null) {
            TreatmentPlanItem item = treatmentPlanItemJpaRepository.findById(planItemId)
                    .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
            requireAccessibleVisit(item.getSourceVisitId());
            if (!visit.getPatientId().equals(item.getPatientId())
                    || (tooth != null && item.getPatientToothId() != null && !tooth.getId().equals(item.getPatientToothId()))
                    || (diagnosisId != null && item.getDiagnosisId() != null && !diagnosisId.equals(item.getDiagnosisId()))
                    || (tooth != null && item.getToothNumber() != null && tooth.getToothNumber() != item.getToothNumber())) {
                throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.ACCESS_DENIED);
            }
        }
    }

    private void resolveDiagnosisForProcedure(Visit visit, VisitDiagnosis diagnosis, UUID actorId) {
        diagnosis.setClinicalStatus("RESOLVED");
        diagnosis.setResolvedAt(java.time.OffsetDateTime.now());
        diagnosis.setResolvedBy(actorId);
        diagnosis.setResolvedInVisitId(visit.getId());
        VisitDiagnosis savedDiagnosis = visitDiagnosisJpaRepository.save(diagnosis);
        if (savedDiagnosis.getPatientToothId() != null && savedDiagnosis.getToothCondition() != null
                && !visitDiagnosisJpaRepository.existsByPatientToothIdAndToothConditionAndClinicalStatusAndIdNot(
                savedDiagnosis.getPatientToothId(), savedDiagnosis.getToothCondition(), "ACTIVE", savedDiagnosis.getId())) {
            removeResolvedConditionFromTooth(visit, savedDiagnosis, actorId);
        }
    }

    private void clearConditionsForImplant(Visit visit, PatientTooth tooth, UUID actorId, UUID clinicalActorId) {
        List<ToothCondition> oldConditions = List.copyOf(tooth.getConditions());
        if (oldConditions.size() == 1 && oldConditions.contains(ToothCondition.NOT_ASSESSED)) return;
        List<ToothRestoration> restorations = List.copyOf(tooth.getRestorations());
        Integer oldMobilityGrade = tooth.getMobilityGrade();
        List<ToothFinding> oldFindings = List.copyOf(tooth.getFindings());
        tooth.setConditions(List.of(ToothCondition.NOT_ASSESSED));
        tooth.setFindings(ToothClinicalRules.toLegacyFindings(tooth.getConditions(), restorations));
        tooth.setUpdatedBy(actorId);
        PatientTooth savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        saveVisitToothHistory(visit, savedTooth, oldFindings, oldConditions, restorations,
                oldMobilityGrade, actorId, clinicalActorId, "IMPLANT_REPLACED_TOOTH_CONDITIONS",
                "Diagnosticele active au fost închise la înregistrarea implantului.");
    }

    private boolean canAccessVisit(UUID visitId) {
        try {
            requireAccessibleVisit(visitId);
            return true;
        } catch (BaseException ignored) {
            return false;
        }
    }

    private Visit requireAccessibleVisit(UUID visitId) {
        Visit visit = visitJpaRepository.findById(visitId)
                .orElseThrow(() -> new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.VISIT_NOT_FOUND));
        var actor = authenticatedUserProvider.requireUserDetails();
        if (!"ADMIN".equals(actor.getRole()) && !actor.getBranchIds().contains(visit.getBranchId())) {
            throw new BaseException(HttpStatus.FORBIDDEN.value(), ErrorCode.ACCESS_DENIED);
        }
        return visit;
    }

    private PatientTooth resolveTooth(Visit visit, UUID toothId, Integer toothNumber) {
        if (toothId == null) {
            if (toothNumber == null) return null;
            validateToothNumber(toothNumber);
            return patientToothJpaRepository
                    .findByPatientIdAndToothNumberAndCurrentTrue(visit.getPatientId(), toothNumber)
                    .orElse(null);
        }
        PatientTooth tooth = patientToothJpaRepository.findByIdAndPatientId(toothId, visit.getPatientId())
                .orElseThrow(() -> new BaseException(
                        HttpStatus.NOT_FOUND.value(), ErrorCode.PATIENT_TOOTH_NOT_FOUND));
        if (toothNumber != null && toothNumber != tooth.getToothNumber()) {
            throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.INVALID_TOOTH_NUMBER);
        }
        return tooth;
    }

    private void applyToothCondition(
            Visit visit,
            PatientTooth tooth,
            ToothCondition condition,
            UUID actorId,
            UUID clinicalActorId,
            String diagnosisName) {
        List<ToothCondition> oldConditions = List.copyOf(tooth.getConditions());
        List<ToothRestoration> restorations = List.copyOf(tooth.getRestorations());
        Integer oldMobilityGrade = tooth.getMobilityGrade();
        List<ToothCondition> updatedConditions;
        if (condition == ToothCondition.MISSING || condition == ToothCondition.HEALTHY
                || condition == ToothCondition.NOT_ASSESSED) {
            updatedConditions = List.of(condition);
        } else {
            updatedConditions = new java.util.ArrayList<>(oldConditions);
            updatedConditions.removeAll(List.of(
                    ToothCondition.NOT_ASSESSED, ToothCondition.HEALTHY, ToothCondition.MISSING));
            if (!updatedConditions.contains(condition)) updatedConditions.add(condition);
        }
        updatedConditions = ToothClinicalRules.normalizeConditions(updatedConditions);
        if (oldConditions.equals(updatedConditions)) return;

        List<ToothFinding> oldFindings = List.copyOf(tooth.getFindings());
        tooth.setConditions(updatedConditions);
        if (updatedConditions.contains(ToothCondition.MISSING)) tooth.setMobilityGrade(null);
        ToothClinicalRules.validateMobilityForConditions(updatedConditions, tooth.getMobilityGrade());
        tooth.setFindings(ToothClinicalRules.toLegacyFindings(updatedConditions, restorations));
        tooth.setUpdatedBy(actorId);
        PatientTooth savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        saveVisitToothHistory(visit, savedTooth, oldFindings, oldConditions, restorations,
                oldMobilityGrade, actorId, clinicalActorId, "VISIT_DIAGNOSIS_RECORDED",
                "Diagnosticul «%s» a fost asociat vizitei.".formatted(diagnosisName));
    }

    private void applyToothRestoration(
            Visit visit,
            PatientTooth tooth,
            ToothRestoration restoration,
            UUID actorId,
            UUID clinicalActorId,
            String procedureName) {
        List<ToothCondition> conditions = List.copyOf(tooth.getConditions());
        List<ToothRestoration> oldRestorations = List.copyOf(tooth.getRestorations());
        Integer oldMobilityGrade = tooth.getMobilityGrade();
        List<ToothRestoration> updatedRestorations = new java.util.ArrayList<>(oldRestorations);
        if (!updatedRestorations.contains(restoration)) updatedRestorations.add(restoration);
        updatedRestorations = ToothClinicalRules.normalizeRestorations(updatedRestorations);
        if (oldRestorations.equals(updatedRestorations)) return;

        List<ToothFinding> oldFindings = List.copyOf(tooth.getFindings());
        tooth.setRestorations(updatedRestorations);
        tooth.setFindings(ToothClinicalRules.toLegacyFindings(conditions, updatedRestorations));
        tooth.setUpdatedBy(actorId);
        PatientTooth savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        saveVisitToothHistory(visit, savedTooth, oldFindings, conditions, oldRestorations,
                oldMobilityGrade, actorId, clinicalActorId, "VISIT_RESTORATION_RECORDED",
                "Procedura «%s» a actualizat restaurările dintelui.".formatted(procedureName));
    }

    private void saveVisitToothHistory(
            Visit visit,
            PatientTooth tooth,
            List<ToothFinding> oldFindings,
            List<ToothCondition> oldConditions,
            List<ToothRestoration> oldRestorations,
            Integer oldMobilityGrade,
            UUID actorId,
            UUID clinicalActorId,
            String eventType,
            String description) {
        ToothHistory history = new ToothHistory();
        history.setPatientToothId(tooth.getId());
        history.setVisitId(visit.getId());
        history.setClinicalActorId(clinicalActorId);
        history.setOldFindings(oldFindings);
        history.setNewFindings(tooth.getFindings());
        history.setOldConditions(oldConditions);
        history.setNewConditions(tooth.getConditions());
        history.setOldRestorations(oldRestorations);
        history.setNewRestorations(tooth.getRestorations());
        history.setOldMobilityGrade(oldMobilityGrade);
        history.setNewMobilityGrade(tooth.getMobilityGrade());
        history.setEventType(eventType);
        history.setOldToothType(tooth.getToothType());
        history.setNewToothType(tooth.getToothType());
        history.setOldToothNumber(tooth.getToothNumber());
        history.setNewToothNumber(tooth.getToothNumber());
        history.setDescription(description);
        history.setNotes(tooth.getNotes());
        history.setChangedBy(actorId);
        toothHistoryJpaRepository.save(history);
    }

    private void validateToothNumber(int toothNumber) {
        ToothType type = toothNumber / 10 >= 5 ? ToothType.PRIMARY : ToothType.PERMANENT;
        ToothClinicalRules.validateToothNumber(toothNumber, type);
    }

    private UUID resolveClinician(Visit visit, UUID requestedClinicianId) {
        UUID clinicianId = requestedClinicianId == null ? visit.getDoctorId() : requestedClinicianId;
        if (!userJpaRepository.existsById(clinicianId)) {
            throw new BaseException(HttpStatus.NOT_FOUND.value(), ErrorCode.DOCTOR_NOT_FOUND);
        }
        if (!"ADMIN".equals(authenticatedUserProvider.requireUserDetails().getRole())
                && !userJpaRepository.existsByIdAndBranches_Id(clinicianId, visit.getBranchId())) {
            throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.ASSIGNED_USER_BRANCH_MISMATCH);
        }
        return clinicianId;
    }

    private Map<UUID, User> loadUsers(List<UUID> userIds) {
        return userJpaRepository.findAllById(userIds.stream().filter(java.util.Objects::nonNull).distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, user -> user));
    }

    private VisitDiagnosisResponse toDiagnosisResponse(VisitDiagnosis diagnosis, Map<UUID, User> users) {
        return new VisitDiagnosisResponse()
                .diagnosisId(diagnosis.getId())
                .visitId(diagnosis.getVisitId())
                .patientToothId(diagnosis.getPatientToothId())
                .toothNumber(diagnosis.getToothNumber())
                .diagnosisName(diagnosis.getDiagnosisName())
                .diagnosisCode(diagnosis.getDiagnosisCode())
                .toothCondition(diagnosis.getToothCondition() == null
                        ? null
                        : com.monadent.contracts.visits.ToothConditionCode.valueOf(diagnosis.getToothCondition().name()))
                .codeSystem(diagnosis.getCodeSystem())
                .classification(diagnosis.getClassification())
                .classificationSystem(diagnosis.getClassificationSystem())
                .diagnosisCategory(diagnosis.getDiagnosisCategory())
                .affectedArea(diagnosis.getAffectedArea())
                .notes(diagnosis.getNotes())
                .diagnosedBy(diagnosis.getDiagnosedBy())
                .diagnosedByName(displayName(users.get(diagnosis.getDiagnosedBy())))
                .recordedBy(diagnosis.getRecordedBy())
                .recordedByName(displayName(users.get(diagnosis.getRecordedBy())))
                .diagnosedAt(diagnosis.getDiagnosedAt())
                .createdAt(diagnosis.getCreatedAt())
                .clinicalStatus(VisitDiagnosisResponse.ClinicalStatusEnum.valueOf(diagnosis.getClinicalStatus()))
                .resolvedAt(diagnosis.getResolvedAt())
                .resolvedByName(diagnosis.getResolvedBy() == null ? null : displayName(users.get(diagnosis.getResolvedBy())))
                .resolvedInVisitId(diagnosis.getResolvedInVisitId());
    }

    private VisitToothAssessmentResponse toToothAssessmentResponse(
            VisitToothAssessment assessment,
            Map<UUID, User> users) {
        User assessor = users.get(assessment.getAssessedBy());
        User recorder = users.get(assessment.getRecordedBy());
        return new VisitToothAssessmentResponse()
                .assessmentId(assessment.getId())
                .visitId(assessment.getVisitId())
                .toothNumber(assessment.getToothNumber())
                .assessedAt(assessment.getAssessedAt())
                .assessedBy(assessment.getAssessedBy())
                .assessedByName(assessor == null ? "Medic indisponibil" : assessor.getName() + " " + assessor.getSurname())
                .recordedByName(recorder == null ? "Utilizator indisponibil" : recorder.getName() + " " + recorder.getSurname())
                .result(VisitToothAssessmentResponse.ResultEnum.NO_NEW_FINDING)
                .notes(assessment.getNotes())
                .updatedAt(assessment.getUpdatedAt());
    }

    private TreatmentPlanItemResponse toTreatmentPlanResponse(TreatmentPlanItem item, Map<UUID, User> users) {
        return new TreatmentPlanItemResponse()
                .itemId(item.getId())
                .patientId(item.getPatientId())
                .sourceVisitId(item.getSourceVisitId())
                .diagnosisId(item.getDiagnosisId())
                .toothNumber(item.getToothNumber())
                .name(item.getName())
                .category(item.getCategory())
                .affectedArea(item.getAffectedArea())
                .priority(TreatmentPlanItemResponse.PriorityEnum.valueOf(item.getPriority()))
                .status(TreatmentPlanStatus.valueOf(item.getStatus()))
                .plannedFor(item.getPlannedFor())
                .notes(item.getNotes())
                .createdByName(displayName(users.get(item.getCreatedBy())))
                .updatedByName(displayName(users.get(item.getUpdatedBy())))
                .createdAt(item.getCreatedAt())
                .updatedAt(item.getUpdatedAt());
    }

    private VisitProcedureResponse toProcedureResponse(VisitProcedure procedure, Map<UUID, User> users) {
        return new VisitProcedureResponse()
                .procedureId(procedure.getId())
                .visitId(procedure.getVisitId())
                .patientToothId(procedure.getPatientToothId())
                .toothNumber(procedure.getToothNumber())
                .procedureName(procedure.getProcedureName())
                .diagnosisId(procedure.getDiagnosisId())
                .treatmentPlanItemId(procedure.getTreatmentPlanItemId())
                .procedureCode(procedure.getProcedureCode())
                .resultingRestoration(procedure.getResultingRestoration() == null
                        ? null
                        : com.monadent.contracts.visits.ToothRestorationCode.valueOf(procedure.getResultingRestoration().name()))
                .codeSystem(procedure.getCodeSystem())
                .affectedArea(procedure.getAffectedArea())
                .materials(procedure.getMaterials())
                .outcome(procedure.getOutcome())
                .notes(procedure.getNotes())
                .performedBy(procedure.getPerformedBy())
                .performedByName(displayName(users.get(procedure.getPerformedBy())))
                .recordedBy(procedure.getRecordedBy())
                .recordedByName(displayName(users.get(procedure.getRecordedBy())))
                .performedAt(procedure.getPerformedAt())
                .createdAt(procedure.getCreatedAt());
    }

    private String displayName(User user) {
        return user == null ? "Utilizator necunoscut" : (user.getName() + " " + user.getSurname()).trim();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
