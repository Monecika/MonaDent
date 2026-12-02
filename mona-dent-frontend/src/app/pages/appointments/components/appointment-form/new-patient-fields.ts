import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CustomCalendar } from '../../../../components/custom-inputs/custom-calendar/custom-calendar';
import { CustomSelectInput, SelectOption } from '../../../../components/custom-inputs/custom-select-input/custom-select-input';
import { AppointmentFormGroup } from './appointment-form.models';

@Component({
  selector: 'app-new-patient-fields',
  imports: [ReactiveFormsModule, CustomCalendar, CustomSelectInput],
  templateUrl: './new-patient-fields.html',
})
export class NewPatientFields {
  readonly form = input.required<AppointmentFormGroup>();
  readonly currentYear = new Date().getFullYear();

  readonly genderOptions: SelectOption[] = [
    { value: 'MALE', label: 'Masculin' },
    { value: 'FEMALE', label: 'Feminin' },
  ];

  setGender(value: string): void {
    if (value === 'MALE' || value === 'FEMALE') {
      this.form().controls.newPatientGender.setValue(value);
    }
  }

  setDateOfBirth(date: Date): void {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    this.form().controls.newPatientDateOfBirth.setValue(`${year}-${month}-${day}`);
  }
}
