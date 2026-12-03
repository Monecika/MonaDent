import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { LucidePencil } from '@lucide/angular';
import {
  EMPTY,
  catchError,
  distinctUntilChanged,
  filter,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import { AppointmentResponse } from '../../core/models/appointment';
import { PatientResponse } from '../../core/models/patient';
import { AppointmentService } from '../../core/services/appointment-service';
import { PatientService } from '../../core/services/patient-service';
import { VisitDiagnosis, VisitResponse, TreatmentPlanItem, VisitToothAssessment } from '../../core/models/visit';
import { VisitService } from '../../core/services/visit-service';
import { PatientToothHistoryResponse, PatientToothResponse } from '../../core/models/patient-tooth';
import { PatientToothService } from '../../core/services/patient-tooth-service';
import { Button } from '../../components/custom-inputs/button/button';
import { Container } from '../../components/container/container';
import { Overview } from './components/overview/overview';
import { Visits } from './components/visits/visits';
import { Appointments } from './components/appointments/appointments';
import { Files } from './components/files/files';
import {
  AppointmentForm,
  AppointmentFormData,
} from '../appointments/components/appointment-form/appointment-form';
import { VisitForm } from './components/visits/visit-form';
import { PatientForm } from '../patients/components/patient-form/patient-form';
import { LocalizedDatePipe } from '../../core/pipes/localized-date-pipe';
import { HttpErrorService } from '../../core/services/http-error-service';
import { MedicalRecordExport } from './components/medical-record-export/medical-record-export';

@Component({
  selector: 'app-patient-details',
  imports: [
    Button,
    Container,
    LocalizedDatePipe,
    LucidePencil,
    MedicalRecordExport,
    Overview,
    Visits,
    Appointments,
    Files,
    AppointmentForm,
    VisitForm,
    PatientForm,
  ],
  templateUrl: './patient-details.html',
  styleUrl: './patient-details.css',
})
export class PatientDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly appointmentService = inject(AppointmentService);
  private readonly visitService = inject(VisitService);
  private readonly patientToothService = inject(PatientToothService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly httpErrorService = inject(HttpErrorService);

  readonly tabs = [
    { label: 'Prezentare generală', value: 'overview' },
    { label: 'Vizite', value: 'visits' },
    { label: 'Programări', value: 'appointments' },
    { label: 'Fișiere și radiografii', value: 'files' },
  ];

  activeTab = 'overview';
  readonly toothHistory = signal<PatientToothHistoryResponse[]>([]);
  readonly toothHistoryError = signal('');
  readonly toothError = signal('');
  readonly isLoading = signal(true);
  readonly patient = signal<PatientResponse | null>(null);
  readonly appointments = signal<AppointmentResponse[]>([]);
  readonly visits = signal<VisitResponse[]>([]);
  readonly activeDiagnoses = signal<VisitDiagnosis[]>([]);
  readonly treatmentPlan = signal<TreatmentPlanItem[]>([]);
  readonly toothAssessments = signal<VisitToothAssessment[]>([]);
  readonly visitRecordRequest = signal<{ visitId: string; requestId: number; toothNumber?: number } | null>(null);
  readonly isAppointmentFormOpen = signal(false);
  readonly appointmentFormData = signal<AppointmentFormData | null>(null);
  readonly isVisitFormOpen = signal(false);
  readonly pendingVisitToothNumber = signal<number | null>(null);
  readonly isPatientFormOpen = signal(false);
  readonly errorMessage = signal('');
  readonly initialTeeth = signal<PatientToothResponse[]>([]);
  private visitRecordRequestId = 0;

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        filter((patientId): patientId is string => patientId !== null),
        distinctUntilChanged(),
        switchMap((patientId) => {
          this.isLoading.set(true);
          this.errorMessage.set('');
          this.toothError.set('');
          this.toothHistoryError.set('');
          this.toothHistory.set([]);
          this.initialTeeth.set([]);

          return forkJoin({
            patient: this.patientService.getPatient(patientId),
            appointments: this.appointmentService.getPatientAppointments(patientId),
            visits: this.visitService.getPatientVisits(patientId),
            teeth: this.patientToothService.getPatientTeeth(patientId).pipe(
              catchError((error) => {
                console.error('Failed to load patient teeth:', error);
                this.toothError.set(
                  this.httpErrorService.message(error, 'Odontograma nu s-a putut încărca.'),
                );
                return of([] as PatientToothResponse[]);
              }),
            ),
            toothHistory: this.patientToothService.getPatientToothHistory(patientId).pipe(
              catchError((error) => {
                console.error('Failed to load patient tooth history:', error);
                this.toothHistoryError.set(
                  this.httpErrorService.message(error, 'Istoricul dinților nu s-a putut încărca.'),
                );
                return of([] as PatientToothHistoryResponse[]);
              }),
            ),
          }).pipe(
            map(({ patient, appointments, visits, teeth, toothHistory }) => ({
              patient,
              appointments,
              visits,
              teeth,
              toothHistory,
            })),
            catchError((error) => {
              console.error('Failed to load patient details:', error);
              if (error instanceof HttpErrorResponse && error.status === 404) {
                this.errorMessage.set('Pacientul nu a fost găsit.');
                return EMPTY;
              }
              this.errorMessage.set(
                this.httpErrorService.message(
                  error,
                  'Detaliile pacientului nu s-au putut încărca. Încearcă din nou.',
                ),
              );
              return EMPTY;
            }),
            finalize(() => this.isLoading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ patient, appointments, visits, teeth, toothHistory }) => {
        this.patient.set(patient);
        this.appointments.set(appointments);
        this.visits.set(visits);
        this.toothHistory.set(toothHistory);
        this.initialTeeth.set(teeth);
        this.loadClinicalOverview(patient.patientId);
        if (!patient) this.errorMessage.set('Pacientul nu a fost găsit.');
      });
  }

  getInitials(patient: PatientResponse): string {
    return `${patient.name.charAt(0)}${patient.surname.charAt(0)}`.toUpperCase();
  }

  openAppointmentForm(patient: PatientResponse): void {
    this.appointmentFormData.set({
      patientId: patient.patientId,
      patientName: `${patient.name} ${patient.surname}`,
      date: new Date(),
      time: '',
      duration: '30',
    });
    this.isAppointmentFormOpen.set(true);
  }

  openEditAppointment(appointment: AppointmentResponse): void {
    const date = new Date(appointment.appointmentDate);
    this.appointmentFormData.set({
      id: appointment.appointmentId,
      patientId: appointment.patient.patientId,
      patientName: `${appointment.patient.name} ${appointment.patient.surname}`,
      date,
      time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
      duration: String(appointment.durationMinutes),
      doctorId: appointment.employee.employeeId,
      doctorName: `${appointment.employee.name} ${appointment.employee.surname}`,
      reason: appointment.description,
      notes: appointment.notes,
      status: appointment.status,
    });
    this.isAppointmentFormOpen.set(true);
  }

  onAppointmentSaved(appointment: AppointmentResponse): void {
    this.appointments.update((appointments) => {
      const existingIndex = appointments.findIndex(
        (item) => item.appointmentId === appointment.appointmentId,
      );
      if (existingIndex < 0) return [...appointments, appointment];

      return appointments.map((item) =>
        item.appointmentId === appointment.appointmentId ? appointment : item,
      );
    });
  }

  onAppointmentDeleted(appointmentId: string): void {
    this.appointments.update((appointments) =>
      appointments.filter((appointment) => appointment.appointmentId !== appointmentId),
    );
    this.isAppointmentFormOpen.set(false);
    this.appointmentFormData.set(null);
  }

  onVisitSaved(visit: VisitResponse): void {
    this.visits.update((visits) => [visit, ...visits.filter((item) => item.visitId !== visit.visitId)]);
    this.isVisitFormOpen.set(false);
    this.requestVisitRecord(visit.visitId, this.pendingVisitToothNumber() ?? undefined);
    this.pendingVisitToothNumber.set(null);
  }

  openVisitForm(toothNumber?: number): void {
    this.pendingVisitToothNumber.set(toothNumber ?? null);
    this.isVisitFormOpen.set(true);
  }

  closeVisitForm(): void {
    this.isVisitFormOpen.set(false);
    this.pendingVisitToothNumber.set(null);
  }

  requestVisitRecord(visitId: string, toothNumber?: number): void {
    this.visitRecordRequest.set({ visitId, requestId: ++this.visitRecordRequestId, toothNumber });
  }

  private loadClinicalOverview(patientId: string): void {
    const visitList = this.visits();
    const assessments$ = visitList.length
      ? forkJoin(visitList.map((visit) => this.visitService.getToothAssessments(visit.visitId).pipe(
          catchError((error) => {
            console.error('Failed to load visit tooth assessments:', error);
            return of([] as VisitToothAssessment[]);
          }),
        )))
      : of([] as VisitToothAssessment[][]);
    forkJoin({
      diagnoses: this.visitService.getActiveDiagnoses(patientId).pipe(
        catchError((error) => {
          console.error('Failed to load active patient diagnoses:', error);
          return of([] as VisitDiagnosis[]);
        }),
      ),
      plan: this.visitService.getTreatmentPlan(patientId).pipe(
        catchError((error) => {
          console.error('Failed to load patient treatment plan:', error);
          return of([] as TreatmentPlanItem[]);
        }),
      ),
      assessments: assessments$,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ diagnoses, plan, assessments }) => {
      if (this.patient()?.patientId !== patientId) return;
      this.activeDiagnoses.set(diagnoses);
      this.treatmentPlan.set(plan);
      this.toothAssessments.set(assessments.flat());
    });
  }

  refreshClinicalData(): void {
    const patientId = this.patient()?.patientId;
    if (!patientId) return;
    this.loadClinicalOverview(patientId);
    forkJoin({
      teeth: this.patientToothService.getPatientTeeth(patientId),
      history: this.patientToothService.getPatientToothHistory(patientId),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ teeth, history }) => {
        this.initialTeeth.set(teeth);
        this.toothHistory.set(history);
      },
      error: (error) => this.toothError.set(this.httpErrorService.message(error, 'Fișa dentară nu s-a putut actualiza.')),
    });
  }

  onPatientUpdated(patient: PatientResponse): void {
    const birthDateChanged = this.patient()?.dateOfBirth !== patient.dateOfBirth;
    this.patient.set(patient);
    if (!birthDateChanged) return;

    forkJoin({
      teeth: this.patientToothService.getPatientTeeth(patient.patientId).pipe(
        catchError((error) => {
          this.toothError.set(this.httpErrorService.message(error, 'Odontograma nu s-a putut încărca.'));
          return of([] as PatientToothResponse[]);
        }),
      ),
      history: this.patientToothService.getPatientToothHistory(patient.patientId).pipe(
        catchError((error) => {
          this.toothHistoryError.set(this.httpErrorService.message(error, 'Istoricul dinților nu s-a putut încărca.'));
          return of([] as PatientToothHistoryResponse[]);
        }),
      ),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ teeth, history }) => {
      this.initialTeeth.set(teeth);
      this.toothHistory.set(history);
    });
  }

}
