import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  catchError,
  EMPTY,
  filter,
  finalize,
  map,
  Observable,
  of,
  switchMap,
  tap,
} from 'rxjs';

import {
  CustomSelectInput,
  SelectOption,
} from '../../../../components/custom-inputs/custom-select-input/custom-select-input';
import { CustomCalendar } from '../../../../components/custom-inputs/custom-calendar/custom-calendar';
import { BaseForm } from '../../../../components/base-form/base-form';
import { ConfirmationDialog } from '../../../../components/confirmation-dialog/confirmation-dialog';
import { PatientService } from '../../../../core/services/patient-service';
import {
  PatientResponse,
} from '../../../../core/models/patient';
import { UserService } from '../../../../core/services/user-service';
import { BranchStore } from '../../../../core/stores/branch-store';
import { AppointmentService } from '../../../../core/services/appointment-service';
import {
  AppointmentResponse,
  AppointmentStatus,
  CreateAppointmentRequest,
} from '../../../../core/models/appointment';
import { HttpErrorService } from '../../../../core/services/http-error-service';
import { prepareAppointmentForm } from './appointment-form.utils';
import { AppointmentFormGroup } from './appointment-form.models';
import { NewPatientFields } from './new-patient-fields';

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

@Component({
  selector: 'app-appointment-form',
  imports: [ReactiveFormsModule, BaseForm, CustomSelectInput, CustomCalendar, ConfirmationDialog, NewPatientFields],
  templateUrl: './appointment-form.html',
  styleUrl: './appointment-form.css',
})
export class AppointmentForm implements OnInit {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly fb = inject(FormBuilder);
  private readonly patientService = inject(PatientService);
  private readonly userService = inject(UserService);
  private readonly branchStore = inject(BranchStore);
  private readonly appointmentService = inject(AppointmentService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly httpErrorService = inject(HttpErrorService);

  private readonly selectedBranch$ = toObservable(this.branchStore.selectedBranch);

  data = input<AppointmentFormData | null>(null);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  close = output<void>();
  saved = output<AppointmentResponse>();
  patientCreated = output<PatientResponse>();
  delete = output<string>();

  appointmentId: string | null = null;
  readonly isDeleting = signal(false);
  readonly isDeleteConfirmOpen = signal(false);
  readonly deleteError = signal('');
  validationError = '';
  readonly form: AppointmentFormGroup = this.fb.nonNullable.group({
    isPatientNotRegistered: [false],
    patientId: ['', Validators.required],
    newPatientName: [''],
    newPatientSurname: [''],
    newPatientDateOfBirth: [''],
    newPatientGender: ['' as '' | 'MALE' | 'FEMALE'],
    newPatientHomeAddress: [''],
    newPatientAllergies: [''],
    newPatientDiseases: [''],
    newPatientProfession: [''],
    newPatientPhone: [''],
    selectedDate: [new Date()],
    duration: ['30', Validators.required],
    time: ['', Validators.required],
    doctorId: ['', Validators.required],
    reason: [''],
    notes: [''],
    status: ['SCHEDULED' as AppointmentStatus],
  });

  patientOptions: SelectOption[] = [];
  doctorOptions: SelectOption[] = [];
  get statusOptions(): SelectOption[] {
    return [
      { label: 'Programată', value: 'SCHEDULED' },
      { label: 'În desfășurare', value: 'IN_PROGRESS' },
      { label: 'Finalizată', value: 'COMPLETED' },
      { label: 'Anulată', value: 'CANCELLED' },
      { label: 'Neprezentare', value: 'NO_SHOW' },
    ];
  }

  durationOptions: SelectOption[] = Array.from({ length: 8 }, (_, i) => {
    const minutes = (i + 1) * 15;
    return { label: `${minutes} min`, value: String(minutes) };
  });

  timeOptions: SelectOption[] = Array.from({ length: 36 }, (_, i) => {
    const total = 9 * 60 + i * 15;
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');

    return { label: `${hh}:${mm}`, value: `${hh}:${mm}` };
  });

  constructor() {
    effect(() => {
      const data = this.data();
      if (data) this.applyAppointmentData(data);
    });
  }

  get isEditing(): boolean {
    return this.appointmentId !== null;
  }

  changeStatus(value: string): void {
    switch (value) {
      case 'SCHEDULED':
      case 'IN_PROGRESS':
      case 'COMPLETED':
      case 'CANCELLED':
      case 'NO_SHOW':
        this.form.controls.status.setValue(value);
    }
  }

  ngOnInit(): void {
    this.patientService
      .getPatients()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (patients) => {
          this.patientOptions = patients.map((patient) => ({
            label: this.patientOptionLabel(patient),
            value: patient.patientId,
          }));

          const data = this.data();

          this.patientOptions = this.withOption(
            this.patientOptions,
            data?.patientId,
            data?.patientName,
          );
          this.cdr.markForCheck();
        },
        error: (error) => {
          console.error('Failed to load patients for appointment form:', error);
          this.errorMessage.set(
            this.httpErrorService.message(error, 'Pacienții nu au putut fi încărcați.'),
          );
          this.cdr.markForCheck();
        },
      });

    this.branchStore.loadBranches();

    this.selectedBranch$
      .pipe(
        filter((branch) => branch !== null),
        switchMap((branch) =>
          this.userService.getDoctors(branch.branchId).pipe(
            catchError((error) => {
              console.error(error);
              this.errorMessage.set(
                this.httpErrorService.message(error, 'Medicii nu s-au putut încărca. Încearcă din nou.'),
              );
              this.cdr.markForCheck();
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((doctors) => {
        this.doctorOptions = doctors.map((doctor) => ({
          label: `Dr. ${doctor.name} ${doctor.surname}`,
          value: doctor.doctorId,
        }));

        const data = this.data();
        this.doctorOptions = this.withOption(
          this.doctorOptions,
          data?.doctorId,
          data?.doctorName,
        );
        this.cdr.markForCheck();
      });
  }

  private applyAppointmentData(data: AppointmentFormData): void {
    this.appointmentId = data.id ?? null;

    this.form.patchValue({
      selectedDate: data.date,
      patientId: data.patientId ?? '',
      doctorId: data.doctorId ?? '',
      time: data.time,
      duration: data.duration,
      reason: data.reason ?? '',
      notes: data.notes ?? '',
      status: data.status ?? 'SCHEDULED',
    });

    this.timeOptions = this.withOption(this.timeOptions, data.time, data.time);

    this.durationOptions = this.withOption(
      this.durationOptions,
      data.duration,
      `${data.duration} min`,
    );
    this.cdr.markForCheck();
  }

  onPatientRegistrationChange(event: Event): void {
    const input = event.target;

    if (!(input instanceof HTMLInputElement)) return;

    this.setPatientRegistrationMode(input.checked);
  }

  onNewPatientFieldChange(
    field: 'newPatientName' | 'newPatientSurname' | 'newPatientPhone',
    event: Event,
  ): void {
    const input = event.target;

    if (input instanceof HTMLInputElement) {
      this.form.controls[field].setValue(input.value);
    }
  }

  onTextFieldChange(field: 'reason' | 'notes', event: Event): void {
    const input = event.target;

    if (input instanceof HTMLInputElement) {
      this.form.controls[field].setValue(input.value);
    }
  }

  private withOption(
    options: SelectOption[],
    value: string | undefined,
    label: string | undefined,
  ): SelectOption[] {
    if (!value || options.some((option) => option.value === value)) {
      return options;
    }

    return [...options, { label: label || value, value }];
  }

  closeForm(): void {
    if (this.isSubmitting()) return;

    this.close.emit();
  }

  submitForm(): void {
    if (this.isSubmitting()) return;

    this.validationError = '';
    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.validationError = 'Completează toate câmpurile obligatorii.';
      this.cdr.markForCheck();
      return;
    }

    const formValue = this.form.getRawValue();
    const prepared = prepareAppointmentForm(formValue);
    if (!prepared.value) {
      this.validationError = prepared.error;
      this.cdr.markForCheck();
      return;
    }

    const branch = this.branchStore.selectedBranch();
    if (!this.isEditing && !branch) {
      this.errorMessage.set('Selectează o filială înainte de a crea o programare.');
      this.cdr.markForCheck();
      return;
    }

    const patientId$ = prepared.value.newPatient
      ? this.patientService.createPatient(prepared.value.newPatient).pipe(
          tap((patient) => this.useCreatedPatient(patient)),
          map((patient) => patient.patientId),
        )
      : of(formValue.patientId);

    const appointmentDate = prepared.value.appointmentDate.toISOString();
    const { durationMinutes } = prepared.value;
    const saveAppointment = (patientId: string): Observable<AppointmentResponse> => {
      if (this.appointmentId) {
        return this.appointmentService.updateAppointment(this.appointmentId, {
          patientId,
          userId: formValue.doctorId,
          appointmentDate,
          durationMinutes,
          description: formValue.reason.trim(),
          notes: formValue.notes.trim(),
          status: formValue.status,
        });
      }
      const request: CreateAppointmentRequest = {
        branchId: branch!.branchId,
        patientId,
        userId: formValue.doctorId,
        appointmentDate,
        durationMinutes,
        description: formValue.reason.trim(),
        notes: formValue.notes.trim(),
      };
      return this.appointmentService.createAppointment(request);
    };

    this.isSubmitting.set(true);
    patientId$
      .pipe(
        switchMap(saveAppointment),
        finalize(() => {
          this.isSubmitting.set(false);
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (appointment) => {
          this.saved.emit(appointment);
          this.close.emit();
        },
        error: (error) => {
          console.error('Failed to save appointment:', error);
          this.errorMessage.set(
            this.httpErrorService.message(
              error,
              'Programarea nu a putut fi salvată. Verifică detaliile și încearcă din nou.',
            ),
          );
          this.cdr.markForCheck();
        },
      });
  }

  private useCreatedPatient(patient: PatientResponse): void {
    this.patientOptions = this.withOption(
      this.patientOptions,
      patient.patientId,
      this.patientOptionLabel(patient),
    );
    this.setPatientRegistrationMode(false);
    this.form.controls.patientId.setValue(patient.patientId);
    this.patientCreated.emit(patient);
  }

  private setPatientRegistrationMode(isNotRegistered: boolean): void {
    this.form.controls.isPatientNotRegistered.setValue(isNotRegistered);
    if (isNotRegistered) {
      this.form.controls.patientId.clearValidators();
    } else {
      this.form.controls.patientId.setValidators(Validators.required);
    }
    this.form.controls.patientId.updateValueAndValidity();

    const newPatientControls = [
      this.form.controls.newPatientName,
      this.form.controls.newPatientSurname,
      this.form.controls.newPatientDateOfBirth,
      this.form.controls.newPatientGender,
      this.form.controls.newPatientHomeAddress,
      this.form.controls.newPatientPhone,
    ];
    for (const control of newPatientControls) {
      if (isNotRegistered) {
        control.setValidators(Validators.required);
      } else {
        control.clearValidators();
      }
      control.updateValueAndValidity();
    }
  }

  private patientOptionLabel(patient: PatientResponse): string {
    return `${patient.name} ${patient.surname} | ${patient.phone}`;
  }

  deleteAppointment(): void {
    const appointmentId = this.appointmentId;

    if (!appointmentId || this.isDeleting()) return;

    this.isDeleteConfirmOpen.set(true);
  }

  confirmDeleteAppointment(): void {
    const appointmentId = this.appointmentId;
    if (!appointmentId || this.isDeleting()) return;

    this.isDeleteConfirmOpen.set(false);
    this.isDeleting.set(true);
    this.deleteError.set('');
    this.cdr.markForCheck();

    this.appointmentService
      .deleteAppointment(appointmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.delete.emit(appointmentId);
          this.cdr.markForCheck();
        },
        error: (error) => {
          console.error('Failed to delete appointment:', error);
          this.deleteError.set(this.httpErrorService.message(
            error,
            'Programarea nu a putut fi ștearsă. Încearcă din nou.',
          ));
          this.isDeleting.set(false);
          this.cdr.markForCheck();
        },
      });
  }

  cancelDeleteAppointment(): void {
    if (!this.isDeleting()) this.isDeleteConfirmOpen.set(false);
  }
}
