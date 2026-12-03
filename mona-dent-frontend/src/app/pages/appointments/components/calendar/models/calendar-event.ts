import { AppointmentStatus } from '../../../../../core/models/appointment';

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
