import { AppointmentFormPreparation, AppointmentFormValues } from '../models/appointment-form-data';

export function prepareAppointmentForm(values: AppointmentFormValues): AppointmentFormPreparation {
  const appointmentDate = new Date(values.selectedDate);
  const [hours, minutes] = values.time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return { value: null, error: 'Select a valid appointment time.' };
  }
  appointmentDate.setHours(hours, minutes, 0, 0);

  const durationMinutes = Number(values.duration);
  if (
    Number.isNaN(appointmentDate.getTime()) ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return { value: null, error: 'Select a valid date and duration for the appointment.' };
  }

  return { value: { appointmentDate, durationMinutes }, error: null };
}
