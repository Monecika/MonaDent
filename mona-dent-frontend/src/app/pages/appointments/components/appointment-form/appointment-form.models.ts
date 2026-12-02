import { FormControl, FormGroup } from '@angular/forms';
import { AppointmentStatus } from '../../../../core/models/appointment';
import { PatientGender } from '../../../../core/models/patient';

export interface AppointmentControls {
  isPatientNotRegistered: FormControl<boolean>;
  patientId: FormControl<string>;
  newPatientName: FormControl<string>;
  newPatientSurname: FormControl<string>;
  newPatientDateOfBirth: FormControl<string>;
  newPatientGender: FormControl<PatientGender | ''>;
  newPatientHomeAddress: FormControl<string>;
  newPatientAllergies: FormControl<string>;
  newPatientDiseases: FormControl<string>;
  newPatientProfession: FormControl<string>;
  newPatientPhone: FormControl<string>;
  selectedDate: FormControl<Date>;
  duration: FormControl<string>;
  time: FormControl<string>;
  doctorId: FormControl<string>;
  reason: FormControl<string>;
  notes: FormControl<string>;
  status: FormControl<AppointmentStatus>;
}

export type AppointmentFormGroup = FormGroup<AppointmentControls>;
