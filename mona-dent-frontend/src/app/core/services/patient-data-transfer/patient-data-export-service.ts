import { inject, Injectable } from '@angular/core';
import { concatMap, forkJoin, from, map, Observable, toArray } from 'rxjs';
import { PatientDataExport, PatientDataExportEntry } from '../../models/patient-data-export';
import { PatientResponse } from '../../models/patient';
import { AppointmentService } from '../appointment-service';
import { PatientToothService } from '../patient-tooth-service';
import { VisitService } from '../visit-service';

@Injectable({ providedIn: 'root' })
export class PatientDataExportService {
  private readonly appointmentService = inject(AppointmentService);
  private readonly visitService = inject(VisitService);
  private readonly toothService = inject(PatientToothService);

  createExport(patients: PatientResponse[]): Observable<PatientDataExport> {
    return from(patients).pipe(
      concatMap((patient) => forkJoin({
        appointments: this.appointmentService.getPatientAppointments(patient.patientId),
        visits: this.visitService.getPatientVisits(patient.patientId),
        teeth: this.toothService.getPatientTeeth(patient.patientId),
        toothHistory: this.toothService.getPatientToothHistory(patient.patientId),
      }).pipe(
        map((data) => ({ patient, ...data })),
      )),
      toArray(),
      map((entries) => ({
        format: 'mona-dent-patient-data' as const,
        version: 1 as const,
        exportedAt: new Date().toISOString(),
        patients: entries,
      })),
    );
  }

  download(data: PatientDataExport, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
