import { FormControl, FormGroup } from '@angular/forms';
import { AppointmentStatus } from '../../../../core/models/appointment';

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
