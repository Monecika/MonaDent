import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideDownload } from '@lucide/angular';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { Button } from '../../../../components/custom-inputs/button/button';
import { CustomCalendar } from '../../../../components/custom-inputs/custom-calendar/custom-calendar';
import { OrganizationSettings } from '../../../../core/models/organization';
import { PatientResponse } from '../../../../core/models/patient';
import { VisitDiagnosis, VisitProcedure, VisitResponse } from '../../../../core/models/visit';
import { HttpErrorService } from '../../../../core/services/http-error-service';
import { OrganizationService } from '../../../../core/services/organization-service';
import { PatientMedicalRecordPdfService } from '../../../../core/services/patient-medical-record-pdf-service';
import { PatientToothService } from '../../../../core/services/patient-tooth-service';
import { VisitService } from '../../../../core/services/visit-service';

@Component({
  selector: 'app-medical-record-export',
  imports: [Button, CustomCalendar, LucideDownload],
  templateUrl: './medical-record-export.html',
})
export class MedicalRecordExport {
  readonly patient = input.required<PatientResponse>();
  readonly visits = input.required<VisitResponse[]>();
  readonly isOpen = signal(false);
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly error = signal('');
  readonly isGenerating = signal(false);

  private readonly organizationService = inject(OrganizationService);
  private readonly patientToothService = inject(PatientToothService);
  private readonly visitService = inject(VisitService);
  private readonly pdfService = inject(PatientMedicalRecordPdfService);
  private readonly httpErrorService = inject(HttpErrorService);
  private readonly destroyRef = inject(DestroyRef);

  open(): void {
    this.error.set('');
    this.isOpen.set(true);
  }

  setDateFrom(date: Date): void {
    this.dateFrom.set(toLocalDateString(date));
  }

  setDateTo(date: Date): void {
    this.dateTo.set(toLocalDateString(date));
  }

  isDateRangeInvalid(): boolean {
    return !!this.dateFrom() && !!this.dateTo() && this.dateFrom() > this.dateTo();
  }

  generate(): void {
    const from = this.dateFrom();
    const to = this.dateTo();
    if (this.isDateRangeInvalid() || this.isGenerating()) {
      this.error.set('Data de început trebuie să fie înaintea datei de sfârșit.');
      return;
    }

    const patient = this.patient();
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.error.set('Fereastra de imprimare PDF nu s-a deschis. Permite ferestrele pop-up și încearcă din nou.');
      return;
    }

    this.error.set('');
    this.isOpen.set(false);
    this.isGenerating.set(true);
    printWindow.document.write('<!doctype html><title>Se pregătește fișa medicală</title><p>Se pregătește fișa medicală…</p>');
    const visitList = this.visits().filter((visit) => isWithinRange(visit.visitDate, from, to));
    const diagnoses$ = visitList.length
      ? forkJoin(visitList.map((visit) => this.visitService.getDiagnoses(visit.visitId)))
      : of([] as VisitDiagnosis[][]);
    const procedures$ = visitList.length
      ? forkJoin(visitList.map((visit) => this.visitService.getProcedures(visit.visitId)))
      : of([] as VisitProcedure[][]);
    forkJoin({
      organization: this.organizationService.getOrganization(),
      teeth: this.patientToothService.getPatientTeeth(patient.patientId),
      history: this.patientToothService.getPatientToothHistory(patient.patientId),
      diagnoses: diagnoses$,
      procedures: procedures$,
    }).pipe(
      catchError((error: unknown) => {
        printWindow.close();
        this.error.set(this.httpErrorService.message(
          error,
          'Datele organizației sau ale pacientului nu au putut fi încărcate pentru raport.',
        ));
        this.isOpen.set(true);
        return of(null);
      }),
      finalize(() => this.isGenerating.set(false)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((data) => {
      if (!data || printWindow.closed) return;
      if (!hasOrganizationDetails(data.organization)) {
        printWindow.close();
        this.error.set('Completează denumirea organizației și IDNO înainte de a genera fișa medicală.');
        this.isOpen.set(true);
        return;
      }
      try {
        this.pdfService.writePrintView(
          printWindow,
          patient,
          data.organization,
          this.visits(),
          data.diagnoses.flat(),
          data.procedures.flat(),
          data.teeth,
          data.history,
          from,
          to,
        );
      } catch {
        printWindow.close();
        this.error.set('Fișa medicală nu a putut fi generată. Încearcă din nou.');
        this.isOpen.set(true);
      }
    });
  }
}

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hasOrganizationDetails(organization: OrganizationSettings): boolean {
  return Boolean(organization.name.trim() && organization.idno.trim());
}

function isWithinRange(value: string, from: string, to: string): boolean {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  const localDay = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  return (!from || localDay >= from) && (!to || localDay <= to);
}
