import { AppointmentResponse } from './appointment';
import { PatientResponse } from './patient';
import { PatientToothHistoryResponse, PatientToothResponse } from './patient-tooth';
import { VisitResponse } from './visit';

export interface PatientDataExportEntry {
  patient: PatientResponse;
  appointments: AppointmentResponse[];
  visits: VisitResponse[];
  teeth: PatientToothResponse[];
  toothHistory: PatientToothHistoryResponse[];
}

export interface PatientDataExport {
  format: 'mona-dent-patient-data';
  version: 1;
  exportedAt: string;
  patients: PatientDataExportEntry[];
}
