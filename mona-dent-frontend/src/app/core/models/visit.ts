import { ToothCondition, ToothRestoration } from './patient-tooth';

export type VisitStatus = 'IN_PROGRESS' | 'COMPLETED';

export interface VisitResponse {
  visitId: string;
  branchName: string;
  patientId: string;
  doctorRole: string;
  doctorName: string;
  doctorSurname: string;
  appointmentId?: string;
  visitDate: string;
  durationMinutes: number;
  description?: string;
  notes?: string;
  status: VisitStatus;
}

export interface CreateVisitRequest {
  branchId: string;
  patientId: string;
  doctorId: string;
  appointmentId?: string | null;
  visitDate: string;
  durationMinutes: number;
  description?: string;
  notes?: string;
}

export interface VisitDiagnosis {
  diagnosisId: string;
  visitId: string | null;
  patientToothId?: string | null;
  toothNumber?: number | null;
  diagnosisName: string;
  diagnosisCode?: string | null;
  toothCondition?: ToothCondition | null;
  codeSystem?: string | null;
  classification?: string | null;
  classificationSystem?: string | null;
  diagnosisCategory?: string | null;
  affectedArea?: string | null;
  notes?: string | null;
  diagnosedBy?: string | null;
  diagnosedByName: string;
  recordedBy: string;
  recordedByName: string;
  diagnosedAt: string;
  createdAt: string;
  clinicalStatus: 'ACTIVE' | 'RESOLVED';
  resolvedAt?: string | null;
  resolvedByName?: string | null;
  resolvedInVisitId?: string | null;
}

export interface CreateVisitDiagnosisRequest {
  diagnosedBy?: string;
  toothNumber?: number | null;
  diagnosisName: string;
  diagnosisCode?: string;
  toothCondition?: ToothCondition;
  codeSystem?: string;
  classification?: string;
  classificationSystem?: string;
  diagnosisCategory?: string;
  affectedArea?: string;
  notes?: string;
  diagnosedAt: string;
}

export interface VisitProcedure {
  procedureId: string;
  visitId: string;
  patientToothId?: string | null;
  toothNumber?: number | null;
  procedureName: string;
  diagnosisId?: string | null;
  treatmentPlanItemId?: string | null;
  procedureCode?: string | null;
  resultingRestoration?: ToothRestoration | null;
  codeSystem?: string | null;
  affectedArea?: string | null;
  materials?: string | null;
  outcome?: string | null;
  notes?: string | null;
  performedBy?: string | null;
  performedByName: string;
  recordedBy: string;
  recordedByName: string;
  performedAt: string;
  createdAt: string;
}

export interface CreateVisitProcedureRequest {
  performedBy?: string;
  toothNumber?: number | null;
  procedureName: string;
  diagnosisId?: string;
  treatmentPlanItemId?: string;
  procedureCode?: string;
  resultingRestoration?: ToothRestoration;
  codeSystem?: string;
  affectedArea?: string;
  materials?: string;
  outcome?: string;
  notes?: string;
  performedAt: string;
}

export interface VisitToothAssessment {
  assessmentId: string;
  visitId: string;
  toothNumber: number;
  assessedBy?: string;
  assessedByName: string;
  recordedBy?: string;
  recordedByName: string;
  result: 'NO_NEW_FINDING';
  notes?: string | null;
  assessedAt: string;
  updatedAt: string;
}

export interface CreateVisitToothAssessmentRequest {
  toothNumber: number;
  notes?: string;
  assessedBy?: string;
  assessedAt: string;
}

export type TreatmentPlanStatus = 'PROPOSED' | 'ACCEPTED' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'DECLINED' | 'CANCELLED';

export interface TreatmentPlanItem {
  itemId: string;
  patientId: string;
  sourceVisitId: string;
  diagnosisId?: string | null;
  toothNumber?: number | null;
  name: string;
  category?: string | null;
  affectedArea?: string | null;
  priority: 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';
  status: TreatmentPlanStatus;
  plannedFor?: string | null;
  notes?: string | null;
  createdByName: string;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateTreatmentPlanItemRequest {
  diagnosisId?: string;
  toothNumber?: number;
  name: string;
  category?: string;
  affectedArea?: string;
  priority?: TreatmentPlanItem['priority'];
  status?: TreatmentPlanStatus;
  plannedFor?: string;
  notes?: string;
}
