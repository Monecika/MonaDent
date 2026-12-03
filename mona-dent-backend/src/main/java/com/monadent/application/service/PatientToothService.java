package com.monadent.application.service;

import com.monadent.application.port.PatientToothManagement;
import com.monadent.application.security.AuthenticatedUserProvider;
import com.monadent.contracts.teeth.CreatePatientToothRequest;
import com.monadent.contracts.teeth.PatientToothHistoryResponse;
import com.monadent.contracts.teeth.PatientToothResponse;
import com.monadent.contracts.teeth.UpdatePatientToothRequest;
import com.monadent.domain.enums.ToothFinding;
import com.monadent.domain.enums.ToothCondition;
import com.monadent.domain.enums.ToothRestoration;
import com.monadent.domain.enums.ToothType;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import com.monadent.domain.models.entity.PatientTooth;
import com.monadent.domain.models.entity.ToothHistory;
import com.monadent.domain.models.entity.User;
import com.monadent.domain.rules.ToothClinicalRules;
import com.monadent.infrastructure.mapper.PatientToothMapper;
import com.monadent.infrastructure.persistence.PatientJpaRepository;
import com.monadent.infrastructure.persistence.PatientToothJpaRepository;
import com.monadent.infrastructure.persistence.ToothHistoryJpaRepository;
import com.monadent.infrastructure.persistence.UserJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class PatientToothService implements PatientToothManagement {
    private final PatientJpaRepository patientJpaRepository;
    private final PatientToothJpaRepository patientToothJpaRepository;
    private final ToothHistoryJpaRepository toothHistoryJpaRepository;
    private final UserJpaRepository userJpaRepository;
    private final AuthenticatedUserProvider authenticatedUserProvider;
    private final PatientToothMapper patientToothMapper;

    @Override
    @Transactional(readOnly = true)
    public List<PatientToothResponse> getPatientTeeth(UUID patientId) {
        ensurePatientExists(patientId);
        return patientToothJpaRepository
                .findAllByPatientIdAndCurrentTrueOrderByToothNumber(patientId).stream()
                .map(patientToothMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PatientToothHistoryResponse> getPatientToothHistory(UUID patientId) {
        ensurePatientExists(patientId);
        var toothIds = patientToothJpaRepository.findAllByPatientIdOrderByToothNumber(patientId)
                .stream()
                .map(PatientTooth::getId)
                .toList();
        if (toothIds.isEmpty()) {
            return List.of();
        }
        var history = toothHistoryJpaRepository.findAllByPatientToothIdInOrderByChangedAtDesc(toothIds);
        var userIds = history.stream()
                .flatMap(event -> java.util.stream.Stream.of(event.getChangedBy(), event.getClinicalActorId()))
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        var usersById = userJpaRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, user -> user));

        return history.stream()
                .map(event -> toHistoryResponse(event, usersById))
                .toList();
    }

    @Override
    public PatientToothResponse addPatientTooth(UUID patientId, CreatePatientToothRequest request) {
        ensurePatientExists(patientId);
        var tooth = patientToothMapper.toPatientTooth(request);
        ToothClinicalRules.validateToothNumber(tooth.getToothNumber(), tooth.getToothType());
        if (request.getConditions() != null || request.getRestorations() != null) {
            tooth.setConditions(request.getConditions() == null
                    ? List.of(ToothCondition.NOT_ASSESSED)
                    : request.getConditions().stream()
                            .map(value -> ToothCondition.valueOf(value.name()))
                            .toList());
            tooth.setRestorations(request.getRestorations() == null
                    ? List.of()
                    : request.getRestorations().stream()
                            .map(value -> ToothRestoration.valueOf(value.name()))
                            .toList());
            tooth.setConditions(ToothClinicalRules.normalizeConditions(tooth.getConditions()));
            tooth.setRestorations(ToothClinicalRules.normalizeRestorations(tooth.getRestorations()));
            tooth.setFindings(ToothClinicalRules.toLegacyFindings(tooth.getConditions(), tooth.getRestorations()));
        } else {
            tooth.setFindings(ToothClinicalRules.normalizeFindings(request.getFindings() == null
                    ? tooth.getFindings()
                    : request.getFindings().stream()
                            .map(value -> ToothFinding.valueOf(value.name()))
                            .toList()));
            tooth.setConditions(ToothClinicalRules.conditionsFromFindings(tooth.getFindings()));
            tooth.setRestorations(ToothClinicalRules.restorationsFromFindings(tooth.getFindings()));
        }
        ToothClinicalRules.validateMobilityForConditions(tooth.getConditions(), tooth.getMobilityGrade());
        var updatedBy = authenticatedUserProvider.requireUserDetails().getId();
        var currentTeeth = patientToothJpaRepository
                .findAllByPatientIdAndCurrentTrueOrderByToothNumber(patientId);
        var toothInPosition = currentTeeth.stream()
                .filter(existing -> ToothClinicalRules.samePosition(
                        existing.getToothNumber(), tooth.getToothNumber()))
                .findFirst();
        var replacedTooth = toothInPosition.orElse(null);
        if (replacedTooth != null) {
            var existing = replacedTooth;
            if (existing.getToothType() == tooth.getToothType()) {
                throw new BaseException(
                        HttpStatus.CONFLICT.value(),
                        ErrorCode.DUPLICATE_PATIENT_TOOTH);
            }
            existing.setCurrent(false);
            existing.setUpdatedBy(updatedBy);
            patientToothJpaRepository.saveAndFlush(existing);
        }

        tooth.setPatientId(patientId);
        tooth.setUpdatedBy(updatedBy);
        tooth.setCurrent(true);
        var savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        saveHistory(
                savedTooth,
                replacedTooth == null ? "TOOTH_ADDED" : "TOOTH_REPLACED",
                replacedTooth == null ? List.of(ToothFinding.NOT_ASSESSED) : replacedTooth.getFindings(),
                savedTooth.getFindings(),
                replacedTooth == null ? null : replacedTooth.getMobilityGrade(),
                savedTooth.getMobilityGrade(),
                replacedTooth,
                updatedBy,
                replacedTooth == null
                        ? "Added %s tooth %d.".formatted(
                                typeLabel(savedTooth.getToothType()),
                                savedTooth.getToothNumber())
                        : "Replaced %s tooth %d with %s tooth %d.".formatted(
                                typeLabel(replacedTooth.getToothType()),
                                replacedTooth.getToothNumber(),
                                typeLabel(savedTooth.getToothType()),
                                savedTooth.getToothNumber()),
                savedTooth.getNotes());
        return patientToothMapper.toResponse(savedTooth);
    }

    @Override
    public PatientToothResponse updatePatientTooth(
            UUID patientId,
            UUID toothId,
            UpdatePatientToothRequest request) {
        var tooth = patientToothJpaRepository.findByIdAndPatientIdAndCurrentTrue(toothId, patientId)
                .orElseThrow(() -> new BaseException(
                        HttpStatus.NOT_FOUND.value(),
                        ErrorCode.PATIENT_TOOTH_NOT_FOUND));
        var oldFindings = List.copyOf(tooth.getFindings());
        var oldConditions = List.copyOf(tooth.getConditions());
        var oldRestorations = List.copyOf(tooth.getRestorations());
        var oldMobilityGrade = tooth.getMobilityGrade();
        var oldNotes = tooth.getNotes();
        patientToothMapper.updatePatientTooth(request, tooth);
        if (request.getConditions() != null || request.getRestorations() != null) {
            tooth.setConditions(request.getConditions() == null
                    ? oldConditions
                    : request.getConditions().stream()
                            .map(value -> ToothCondition.valueOf(value.name()))
                            .toList());
            tooth.setRestorations(request.getRestorations() == null
                    ? oldRestorations
                    : request.getRestorations().stream()
                            .map(value -> ToothRestoration.valueOf(value.name()))
                            .toList());
            tooth.setConditions(ToothClinicalRules.normalizeConditions(tooth.getConditions()));
            tooth.setRestorations(ToothClinicalRules.normalizeRestorations(tooth.getRestorations()));
            tooth.setFindings(ToothClinicalRules.toLegacyFindings(tooth.getConditions(), tooth.getRestorations()));
        } else if (request.getFindings() != null) {
            tooth.setFindings(ToothClinicalRules.normalizeFindings(request.getFindings().stream()
                    .map(value -> ToothFinding.valueOf(value.name()))
                    .toList()));
            tooth.setConditions(ToothClinicalRules.conditionsFromFindings(tooth.getFindings()));
            tooth.setRestorations(ToothClinicalRules.restorationsFromFindings(tooth.getFindings()));
        }
        tooth.setMobilityGrade(request.getMobilityGrade());
        ToothClinicalRules.validateMobilityForConditions(tooth.getConditions(), tooth.getMobilityGrade());
        var updatedBy = authenticatedUserProvider.requireUserDetails().getId();
        tooth.setUpdatedBy(updatedBy);
        var savedTooth = patientToothJpaRepository.saveAndFlush(tooth);
        var changes = new ArrayList<String>();
        if (!oldFindings.equals(savedTooth.getFindings())) {
            changes.add("Findings changed from %s to %s."
                    .formatted(labelFindings(oldFindings), labelFindings(savedTooth.getFindings())));
        }
        if (!Objects.equals(oldMobilityGrade, savedTooth.getMobilityGrade())) {
            changes.add("Mobility changed from %s to %s."
                    .formatted(mobilityLabel(oldMobilityGrade), mobilityLabel(savedTooth.getMobilityGrade())));
        }
        if (!Objects.equals(oldNotes, savedTooth.getNotes())) {
            changes.add("Notes updated.");
        }
        if (!changes.isEmpty()) {
            saveHistory(
                    savedTooth,
                    "TOOTH_UPDATED",
                    oldFindings,
                    savedTooth.getFindings(),
                    oldMobilityGrade,
                    savedTooth.getMobilityGrade(),
                    null,
                    updatedBy,
                    String.join(" ", changes),
                    savedTooth.getNotes());
        }
        return patientToothMapper.toResponse(savedTooth);
    }

    private void saveHistory(
            PatientTooth tooth,
            String eventType,
            List<ToothFinding> oldFindings,
            List<ToothFinding> newFindings,
            Integer oldMobilityGrade,
            Integer newMobilityGrade,
            PatientTooth previousTooth,
            UUID changedBy,
            String description,
            String notes) {
        var history = new ToothHistory();
        history.setPatientToothId(tooth.getId());
        history.setOldFindings(oldFindings);
        history.setNewFindings(newFindings);
        history.setOldConditions(ToothClinicalRules.conditionsFromFindings(oldFindings));
        history.setNewConditions(ToothClinicalRules.conditionsFromFindings(newFindings));
        history.setOldRestorations(ToothClinicalRules.restorationsFromFindings(oldFindings));
        history.setNewRestorations(ToothClinicalRules.restorationsFromFindings(newFindings));
        history.setOldMobilityGrade(oldMobilityGrade);
        history.setNewMobilityGrade(newMobilityGrade);
        history.setEventType(eventType);
        history.setOldToothType(previousTooth == null ? tooth.getToothType() : previousTooth.getToothType());
        history.setNewToothType(tooth.getToothType());
        history.setOldToothNumber(previousTooth == null ? tooth.getToothNumber() : previousTooth.getToothNumber());
        history.setNewToothNumber(tooth.getToothNumber());
        history.setChangedBy(changedBy);
        history.setDescription(description);
        history.setNotes(notes);
        toothHistoryJpaRepository.save(history);
    }

    private PatientToothHistoryResponse toHistoryResponse(ToothHistory history, java.util.Map<UUID, User> usersById) {
        return new PatientToothHistoryResponse()
                .historyId(history.getId())
                .visitId(history.getVisitId())
                .clinicalActorId(history.getClinicalActorId())
                .clinicalActorName(history.getClinicalActorId() == null
                        ? null
                        : displayNameOrUnknown(usersById.get(history.getClinicalActorId())))
                .patientToothId(history.getPatientToothId())
                .toothNumber(history.getNewToothNumber())
                .toothType(com.monadent.contracts.teeth.ToothType.valueOf(history.getNewToothType().name()))
                .previousToothNumber(history.getOldToothNumber())
                .previousToothType(history.getOldToothType() == null
                        ? null
                        : com.monadent.contracts.teeth.ToothType.valueOf(history.getOldToothType().name()))
                .eventType(history.getEventType())
                .oldFindings(history.getOldFindings().stream()
                        .map(finding -> com.monadent.contracts.teeth.ToothFinding.valueOf(finding.name()))
                        .toList())
                .newFindings(history.getNewFindings().stream()
                        .map(finding -> com.monadent.contracts.teeth.ToothFinding.valueOf(finding.name()))
                        .toList())
                .oldConditions(history.getOldConditions().stream()
                        .map(condition -> com.monadent.contracts.teeth.ToothCondition.valueOf(condition.name()))
                        .toList())
                .newConditions(history.getNewConditions().stream()
                        .map(condition -> com.monadent.contracts.teeth.ToothCondition.valueOf(condition.name()))
                        .toList())
                .oldRestorations(history.getOldRestorations().stream()
                        .map(restoration -> com.monadent.contracts.teeth.ToothRestoration.valueOf(restoration.name()))
                        .toList())
                .newRestorations(history.getNewRestorations().stream()
                        .map(restoration -> com.monadent.contracts.teeth.ToothRestoration.valueOf(restoration.name()))
                        .toList())
                .oldMobilityGrade(history.getOldMobilityGrade())
                .newMobilityGrade(history.getNewMobilityGrade())
                .description(localizedHistoryDescription(history))
                .notes(history.getNotes())
                .changedBy(history.getChangedBy())
                .changedByName(displayNameOrUnknown(usersById.get(history.getChangedBy())))
                .changedAt(history.getChangedAt());
    }

    private String localizedHistoryDescription(ToothHistory history) {
        if ("TOOTH_ADDED".equals(history.getEventType())) {
            return "A fost adăugat dintele %d (%s).".formatted(
                    history.getNewToothNumber(), toothTypeLabel(history.getNewToothType()));
        }
        if ("TOOTH_REPLACED".equals(history.getEventType())) {
            return "Dintele %s a fost înlocuit cu dintele %d (%s).".formatted(
                    history.getOldToothNumber() == null ? "anterior" : history.getOldToothNumber(),
                    history.getNewToothNumber(), toothTypeLabel(history.getNewToothType()));
        }

        List<String> changes = new ArrayList<>();
        if (!Objects.equals(history.getOldConditions(), history.getNewConditions())) {
            changes.add("Starea clinică s-a schimbat din %s în %s.".formatted(
                    conditionLabels(history.getOldConditions()), conditionLabels(history.getNewConditions())));
        }
        if (!Objects.equals(history.getOldRestorations(), history.getNewRestorations())) {
            changes.add("Restaurările s-au schimbat din %s în %s.".formatted(
                    restorationLabels(history.getOldRestorations()), restorationLabels(history.getNewRestorations())));
        }
        if (!Objects.equals(history.getOldFindings(), history.getNewFindings()) && changes.isEmpty()) {
            changes.add("Constatările s-au schimbat din %s în %s.".formatted(
                    findingLabels(history.getOldFindings()), findingLabels(history.getNewFindings())));
        }
        if (!Objects.equals(history.getOldMobilityGrade(), history.getNewMobilityGrade())) {
            changes.add("Mobilitatea s-a schimbat din %s în %s.".formatted(
                    mobilityLabel(history.getOldMobilityGrade()), mobilityLabel(history.getNewMobilityGrade())));
        }
        if (history.getDescription() != null && history.getDescription().toLowerCase().contains("notes updated")) {
            changes.add("Nota clinică a fost actualizată.");
        }
        return changes.isEmpty() ? "Înregistrarea clinică a fost actualizată." : String.join(" ", changes);
    }

    private String conditionLabels(List<ToothCondition> conditions) {
        return conditions.isEmpty() ? "—" : conditions.stream().map(this::conditionLabel).collect(Collectors.joining(", "));
    }

    private String conditionLabel(ToothCondition condition) {
        return switch (condition) {
            case NOT_ASSESSED -> "Neevaluat";
            case HEALTHY -> "Sănătos";
            case CARIES -> "Carie";
            case PULPITIS -> "Pulpită";
            case PERIODONTITIS -> "Periodontită";
            case PERIODONTAL_DISEASE -> "Boală parodontală";
            case ROOT_PROBLEM -> "Afectare radiculară (termen vechi)";
            case TRAUMA -> "Traumă";
            case MISSING -> "Lipsește";
        };
    }

    private String restorationLabels(List<ToothRestoration> restorations) {
        return restorations.isEmpty() ? "—" : restorations.stream().map(this::restorationLabel).collect(Collectors.joining(", "));
    }

    private String restorationLabel(ToothRestoration restoration) {
        return switch (restoration) {
            case FILLING -> "Plombă";
            case CROWN -> "Coroană";
            case IMPLANT -> "Implant";
        };
    }

    private String findingLabels(List<ToothFinding> findings) {
        return findings.isEmpty() ? "—" : findings.stream().map(finding -> switch (finding) {
            case NOT_ASSESSED -> "Neevaluat";
            case HEALTHY -> "Sănătos";
            case CARIES -> "Carie";
            case PULPITIS -> "Pulpită";
            case PERIODONTITIS -> "Periodontită";
            case PERIODONTAL_DISEASE -> "Boală parodontală";
            case ROOT_PROBLEM -> "Afectare radiculară (termen vechi)";
            case TRAUMA -> "Traumă";
            case FILLING -> "Plombă";
            case CROWN -> "Coroană";
            case IMPLANT -> "Implant";
            case MISSING -> "Lipsește";
        }).collect(Collectors.joining(", "));
    }

    private String toothTypeLabel(ToothType toothType) {
        return toothType == ToothType.PRIMARY ? "dinte temporar" : "dinte permanent";
    }

    private String displayNameOrUnknown(User user) {
        return user == null ? "Utilizator necunoscut" : userDisplayName(user);
    }

    private String userDisplayName(User user) {
        return (user.getName() + " " + user.getSurname()).trim();
    }

    private String labelFindings(List<ToothFinding> findings) {
        return findings.stream().map(Enum::name).toList().toString();
    }

    private String mobilityLabel(Integer grade) {
        return grade == null ? "none" : "grade %d".formatted(grade);
    }

    private String typeLabel(ToothType toothType) {
        return toothType == ToothType.PRIMARY ? "temporary" : "permanent";
    }

    private void ensurePatientExists(UUID patientId) {
        if (!patientJpaRepository.existsById(patientId)) {
            throw new BaseException(
                    HttpStatus.NOT_FOUND.value(),
                    ErrorCode.PATIENT_NOT_FOUND);
        }
    }

}
