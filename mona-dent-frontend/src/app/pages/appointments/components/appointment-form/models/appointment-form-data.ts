import { FormControl, FormGroup } from '@angular/forms';
import { AppointmentStatus } from '../../../../../core/models/appointment';

export interface AppointmentFormData {
  id?: string;
  patientId?: string;
  patientName?: string;
  date: Date;
  time: string;
  duration: string;
  doctorId?: string;
  doctorName?: string;
  reason?: string;
  notes?: string;
  status?: AppointmentStatus;
}

export interface AppointmentControls {
  patientId: FormControl<string>;
  selectedDate: FormControl<Date>;
  duration: FormControl<string>;
  time: FormControl<string>;
  doctorId: FormControl<string>;
  reason: FormControl<string>;
  notes: FormControl<string>;
  status: FormControl<AppointmentStatus>;
}

export type AppointmentFormGroup = FormGroup<AppointmentControls>;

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
