import { AppointmentResponse, AppointmentStatus } from '../../../../core/models/appointment';
import { DoctorResponse } from '../../../../core/models/user';

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  color: string;
  backgroundColor: string;
  borderColor: string;
  extendedProps: {
    employeeId: string;
    employeeName: string;
    patientId: string;
    patientName: string;
    description: string;
    notes: string;
    status: AppointmentStatus;
  };
}

export function toCalendarEvent(
  appointment: AppointmentResponse,
  doctorsById: Map<string, DoctorResponse>,
  doctorsByName: Map<string, DoctorResponse>,
  doctorColors: Map<string, string>,
): CalendarEvent | null {
  const start = new Date(appointment.appointmentDate);
  if (
    Number.isNaN(start.getTime()) ||
    !Number.isFinite(appointment.durationMinutes) ||
    appointment.durationMinutes <= 0
  ) {
    return null;
  }

  const patient = appointment.patient;
  const patientName = patient
    ? `${patient.name} ${patient.surname}`.trim()
    : 'Pacient necunoscut';
  const doctor = doctorsById.get(appointment.employee.employeeId) ??
    doctorsByName.get(`${appointment.employee.name} ${appointment.employee.surname}`.trim().toLowerCase());
  const employeeId = doctor?.doctorId ?? appointment.employee.employeeId;
  const color = doctor?.calendarColor ?? doctorColors.get(employeeId) ?? '#2856d8';

  return {
    id: appointment.appointmentId,
    title: patientName,
    start,
    end: new Date(start.getTime() + appointment.durationMinutes * 60_000),
    color,
    backgroundColor: color,
    borderColor: color,
    extendedProps: {
      employeeId,
      employeeName: `${appointment.employee.name} ${appointment.employee.surname}`.trim(),
      patientId: patient?.patientId ?? '',
      patientName,
      description: appointment.description ?? '',
      notes: appointment.notes ?? '',
      status: appointment.status,
    },
  };
}
