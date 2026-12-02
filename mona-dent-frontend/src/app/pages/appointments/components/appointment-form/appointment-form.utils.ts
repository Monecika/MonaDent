import { AppointmentStatus } from '../../../../core/models/appointment';

export interface AppointmentFormValues {
  patientId: string;
  selectedDate: Date;
  duration: string;
  time: string;
  doctorId: string;
  reason: string;
  notes: string;
  status: AppointmentStatus;
}

export interface PreparedAppointmentForm {
  appointmentDate: Date;
  durationMinutes: number;
}

export type AppointmentFormPreparation =
  | { value: PreparedAppointmentForm; error: null }
  | { value: null; error: string };

export function prepareAppointmentForm(values: AppointmentFormValues): AppointmentFormPreparation {
  const appointmentDate = new Date(values.selectedDate);
  const [hours, minutes] = values.time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return { value: null, error: 'Selectează o oră validă pentru programare.' };
  }
  appointmentDate.setHours(hours, minutes, 0, 0);

  const durationMinutes = Number(values.duration);
  if (
    Number.isNaN(appointmentDate.getTime()) ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return { value: null, error: 'Selectează o dată și o durată valide pentru programare.' };
  }

  return { value: { appointmentDate, durationMinutes }, error: null };
}
