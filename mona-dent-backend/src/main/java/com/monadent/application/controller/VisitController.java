package com.monadent.application.controller;

import com.monadent.application.port.VisitManagement;
import com.monadent.application.port.VisitClinicalRecordManagement;
import com.monadent.contracts.visits.CreateVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateVisitProcedureRequest;
import com.monadent.contracts.visits.CreateVisitRequest;
import com.monadent.contracts.visits.VisitDiagnosisResponse;
import com.monadent.contracts.visits.VisitProcedureResponse;
import com.monadent.contracts.visits.VisitResponse;
import com.monadent.contracts.visits.ResolveVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateTreatmentPlanItemRequest;
import com.monadent.contracts.visits.TreatmentPlanItemResponse;
import com.monadent.contracts.visits.UpdateTreatmentPlanStatusRequest;
import com.monadent.contracts.visits.CreateVisitToothAssessmentRequest;
import com.monadent.contracts.visits.VisitToothAssessmentResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/visits")
public class VisitController {
    private final VisitManagement visitManagement;
    private final VisitClinicalRecordManagement visitClinicalRecordManagement;

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<List<VisitResponse>> getPatientVisits(@PathVariable UUID patientId) {
        return ResponseEntity.ok(visitManagement.getPatientVisits(patientId));
    }

    @GetMapping("/patient/{patientId}/active-diagnoses")
    public ResponseEntity<List<VisitDiagnosisResponse>> getPatientActiveDiagnoses(@PathVariable UUID patientId) {
        return ResponseEntity.ok(visitClinicalRecordManagement.getActiveDiagnoses(patientId));
    }

    @GetMapping("/patient/{patientId}/last")
    public ResponseEntity<VisitResponse> getLastPatientVisit(@PathVariable UUID patientId) {
        return visitManagement.getLastPatientVisit(patientId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping
    public ResponseEntity<VisitResponse> createVisit(@Valid @RequestBody CreateVisitRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(visitManagement.createVisit(request));
    }

    @GetMapping("/{visitId}/diagnoses")
    public ResponseEntity<List<VisitDiagnosisResponse>> getVisitDiagnoses(@PathVariable UUID visitId) {
        return ResponseEntity.ok(visitClinicalRecordManagement.getDiagnoses(visitId));
    }

    @PostMapping("/{visitId}/diagnoses")
    public ResponseEntity<VisitDiagnosisResponse> addVisitDiagnosis(
            @PathVariable UUID visitId,
            @Valid @RequestBody CreateVisitDiagnosisRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(visitClinicalRecordManagement.addDiagnosis(visitId, request));
    }

    @PatchMapping("/{visitId}/diagnoses/{diagnosisId}/resolve")
    public ResponseEntity<VisitDiagnosisResponse> resolveVisitDiagnosis(
            @PathVariable UUID visitId,
            @PathVariable UUID diagnosisId,
            @RequestBody ResolveVisitDiagnosisRequest request) {
        return ResponseEntity.ok(visitClinicalRecordManagement.resolveDiagnosis(visitId, diagnosisId, request));
    }

    @GetMapping("/{visitId}/tooth-assessments")
    public ResponseEntity<List<VisitToothAssessmentResponse>> getVisitToothAssessments(@PathVariable UUID visitId) {
        return ResponseEntity.ok(visitClinicalRecordManagement.getToothAssessments(visitId));
    }

    @PostMapping("/{visitId}/tooth-assessments")
    public ResponseEntity<VisitToothAssessmentResponse> saveVisitToothAssessment(
            @PathVariable UUID visitId,
            @Valid @RequestBody CreateVisitToothAssessmentRequest request) {
        return ResponseEntity.ok(visitClinicalRecordManagement.saveToothAssessment(visitId, request));
    }

    @GetMapping("/patient/{patientId}/treatment-plan")
    public ResponseEntity<List<TreatmentPlanItemResponse>> getPatientTreatmentPlan(@PathVariable UUID patientId) {
        return ResponseEntity.ok(visitClinicalRecordManagement.getTreatmentPlan(patientId));
    }

    @PostMapping("/{visitId}/treatment-plan")
    public ResponseEntity<TreatmentPlanItemResponse> addTreatmentPlanItem(
            @PathVariable UUID visitId,
            @Valid @RequestBody CreateTreatmentPlanItemRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(visitClinicalRecordManagement.addTreatmentPlanItem(visitId, request));
    }

    @PatchMapping("/treatment-plan/{itemId}/status")
    public ResponseEntity<TreatmentPlanItemResponse> updateTreatmentPlanStatus(
            @PathVariable UUID itemId,
            @Valid @RequestBody UpdateTreatmentPlanStatusRequest request) {
        return ResponseEntity.ok(visitClinicalRecordManagement.updateTreatmentPlanStatus(itemId, request.getStatus()));
    }

    @GetMapping("/{visitId}/procedures")
    public ResponseEntity<List<VisitProcedureResponse>> getVisitProcedures(@PathVariable UUID visitId) {
        return ResponseEntity.ok(visitClinicalRecordManagement.getProcedures(visitId));
    }

    @PostMapping("/{visitId}/procedures")
    public ResponseEntity<VisitProcedureResponse> addVisitProcedure(
            @PathVariable UUID visitId,
            @Valid @RequestBody CreateVisitProcedureRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(visitClinicalRecordManagement.addProcedure(visitId, request));
    }
}
