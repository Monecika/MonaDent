import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateVisitDiagnosisRequest,
  CreateVisitProcedureRequest,
  CreateVisitRequest,
  VisitDiagnosis,
  VisitProcedure,
  VisitResponse,
  TreatmentPlanItem,
  CreateTreatmentPlanItemRequest,
  TreatmentPlanStatus,
  VisitToothAssessment,
  CreateVisitToothAssessmentRequest,
} from '../models/visit';
import { ApiClient } from './api-client';

@Injectable({
  providedIn: 'root',
})
export class VisitService {
  private readonly api = inject(ApiClient);
  private readonly endpoint = 'visits';

  getPatientVisits(patientId: string): Observable<VisitResponse[]> {
    return this.api.get<VisitResponse[]>(`${this.endpoint}/patient/${patientId}`);
  }

  getLastPatientVisit(patientId: string): Observable<VisitResponse | null> {
    return this.api.get<VisitResponse | null>(`${this.endpoint}/patient/${patientId}/last`);
  }

  createVisit(request: CreateVisitRequest): Observable<VisitResponse> {
    return this.api.post<VisitResponse, CreateVisitRequest>(`${this.endpoint}`, request);
  }

  getDiagnoses(visitId: string): Observable<VisitDiagnosis[]> {
    return this.api.get<VisitDiagnosis[]>(`${this.endpoint}/${visitId}/diagnoses`);
  }

  getActiveDiagnoses(patientId: string): Observable<VisitDiagnosis[]> {
    return this.api.get<VisitDiagnosis[]>(`${this.endpoint}/patient/${patientId}/active-diagnoses`);
  }

  addDiagnosis(visitId: string, request: CreateVisitDiagnosisRequest): Observable<VisitDiagnosis> {
    return this.api.post<VisitDiagnosis, CreateVisitDiagnosisRequest>(
      `${this.endpoint}/${visitId}/diagnoses`,
      request,
    );
  }

  resolveDiagnosis(visitId: string, diagnosisId: string): Observable<VisitDiagnosis> {
    return this.api.patch<VisitDiagnosis, { resolvedAt: string }>(
      `${this.endpoint}/${visitId}/diagnoses/${diagnosisId}/resolve`,
      { resolvedAt: new Date().toISOString() },
    );
  }

  getToothAssessments(visitId: string): Observable<VisitToothAssessment[]> {
    return this.api.get<VisitToothAssessment[]>(`${this.endpoint}/${visitId}/tooth-assessments`);
  }

  saveToothAssessment(visitId: string, request: CreateVisitToothAssessmentRequest): Observable<VisitToothAssessment> {
    return this.api.post<VisitToothAssessment, CreateVisitToothAssessmentRequest>(
      `${this.endpoint}/${visitId}/tooth-assessments`, request,
    );
  }

  getProcedures(visitId: string): Observable<VisitProcedure[]> {
    return this.api.get<VisitProcedure[]>(`${this.endpoint}/${visitId}/procedures`);
  }

  addProcedure(visitId: string, request: CreateVisitProcedureRequest): Observable<VisitProcedure> {
    return this.api.post<VisitProcedure, CreateVisitProcedureRequest>(
      `${this.endpoint}/${visitId}/procedures`,
      request,
    );
  }

  getTreatmentPlan(patientId: string): Observable<TreatmentPlanItem[]> {
    return this.api.get<TreatmentPlanItem[]>(`${this.endpoint}/patient/${patientId}/treatment-plan`);
  }

  addTreatmentPlanItem(visitId: string, request: CreateTreatmentPlanItemRequest): Observable<TreatmentPlanItem> {
    return this.api.post<TreatmentPlanItem, CreateTreatmentPlanItemRequest>(
      `${this.endpoint}/${visitId}/treatment-plan`, request,
    );
  }

  updateTreatmentPlanStatus(itemId: string, status: TreatmentPlanStatus): Observable<TreatmentPlanItem> {
    return this.api.patch<TreatmentPlanItem, { status: TreatmentPlanStatus }>(
      `${this.endpoint}/treatment-plan/${itemId}/status`, { status },
    );
  }
}
