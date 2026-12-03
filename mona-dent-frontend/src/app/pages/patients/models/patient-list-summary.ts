import { AppointmentResponse } from '../../../core/models/appointment';
import { VisitResponse } from '../../../core/models/visit';

export interface PatientListSummary {
  lastVisit: VisitResponse | null;
  nextAppointment: AppointmentResponse | null;
  isLoading: boolean;
  lastVisitError: string;
  nextAppointmentError: string;
}
