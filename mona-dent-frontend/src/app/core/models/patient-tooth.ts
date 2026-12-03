export type ToothType = 'PRIMARY' | 'PERMANENT';

export type ToothFinding =
  | 'NOT_ASSESSED'
  | 'HEALTHY'
  | 'CARIES'
  | 'PULPITIS'
  | 'PERIODONTITIS'
  | 'PERIODONTAL_DISEASE'
  | 'ROOT_PROBLEM'
  | 'TRAUMA'
  | 'FILLING'
  | 'CROWN'
  | 'IMPLANT'
  | 'MISSING';
export type ToothCondition =
  | 'NOT_ASSESSED'
  | 'HEALTHY'
  | 'CARIES'
  | 'PULPITIS'
  | 'PERIODONTITIS'
  | 'PERIODONTAL_DISEASE'
  | 'ROOT_PROBLEM'
  | 'TRAUMA'
  | 'MISSING';
export type ToothRestoration = 'FILLING' | 'CROWN' | 'IMPLANT';
export type MobilityGrade = 1 | 2 | 3;

export interface PatientToothResponse {
  toothId: string;
  patientId: string;
  toothNumber: number;
  toothType: ToothType;
  findings: ToothFinding[];
  conditions: ToothCondition[];
  restorations: ToothRestoration[];
  mobilityGrade?: MobilityGrade;
  notes?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface CreatePatientToothRequest {
  toothNumber: number;
  toothType: ToothType;
  findings?: ToothFinding[];
  conditions?: ToothCondition[];
  restorations?: ToothRestoration[];
  mobilityGrade?: MobilityGrade | null;
  notes?: string;
}

export interface UpdatePatientToothRequest {
  findings?: ToothFinding[] | null;
  conditions?: ToothCondition[] | null;
  restorations?: ToothRestoration[] | null;
  mobilityGrade: MobilityGrade | null;
  notes: string | null;
}

export interface PatientToothHistoryResponse {
  historyId: string;
  visitId?: string | null;
  clinicalActorId?: string | null;
  clinicalActorName?: string | null;
  patientToothId: string;
  toothNumber: number;
  toothType: ToothType;
  previousToothNumber?: number;
  previousToothType?: ToothType;
  eventType: string;
  oldFindings: ToothFinding[];
  newFindings: ToothFinding[];
  oldConditions: ToothCondition[];
  newConditions: ToothCondition[];
  oldRestorations: ToothRestoration[];
  newRestorations: ToothRestoration[];
  oldMobilityGrade?: MobilityGrade;
  newMobilityGrade?: MobilityGrade;
  description: string;
  notes?: string;
  changedBy: string;
  changedByName: string;
  changedAt: string;
}
