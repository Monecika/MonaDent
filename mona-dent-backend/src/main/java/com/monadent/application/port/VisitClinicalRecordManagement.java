package com.monadent.application.port;

import com.monadent.contracts.visits.CreateVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateVisitProcedureRequest;
import com.monadent.contracts.visits.VisitDiagnosisResponse;
import com.monadent.contracts.visits.VisitProcedureResponse;
import com.monadent.contracts.visits.CreateTreatmentPlanItemRequest;
import com.monadent.contracts.visits.TreatmentPlanItemResponse;
import com.monadent.contracts.visits.TreatmentPlanStatus;
import com.monadent.contracts.visits.ResolveVisitDiagnosisRequest;
import com.monadent.contracts.visits.CreateVisitToothAssessmentRequest;
import com.monadent.contracts.visits.VisitToothAssessmentResponse;

import java.util.List;
import java.util.UUID;

public interface VisitClinicalRecordManagement {
    List<VisitDiagnosisResponse> getDiagnoses(UUID visitId);

    List<VisitDiagnosisResponse> getActiveDiagnoses(UUID patientId);

    VisitDiagnosisResponse addDiagnosis(UUID visitId, CreateVisitDiagnosisRequest request);

    VisitDiagnosisResponse resolveDiagnosis(UUID visitId, UUID diagnosisId, ResolveVisitDiagnosisRequest request);

    List<VisitToothAssessmentResponse> getToothAssessments(UUID visitId);

    VisitToothAssessmentResponse saveToothAssessment(UUID visitId, CreateVisitToothAssessmentRequest request);

    List<VisitProcedureResponse> getProcedures(UUID visitId);

    VisitProcedureResponse addProcedure(UUID visitId, CreateVisitProcedureRequest request);

    List<TreatmentPlanItemResponse> getTreatmentPlan(UUID patientId);

    TreatmentPlanItemResponse addTreatmentPlanItem(UUID visitId, CreateTreatmentPlanItemRequest request);

    TreatmentPlanItemResponse updateTreatmentPlanStatus(UUID itemId, TreatmentPlanStatus status);
}
