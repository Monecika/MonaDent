import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppointmentResponse, CreateAppointmentRequest } from '../models/appointment';
import { Branch } from '../models/branch';
import { PatientResponse } from '../models/patient';
import { DoctorResponse } from '../models/user';
import { CreateVisitRequest, VisitResponse } from '../models/visit';
import { PatientDataExportEntry } from './patient-data-export-service';
import { PatientDataImportResult } from './patient-data-import.models';
import { AppointmentService } from './appointment-service';
import { VisitService } from './visit-service';
import { errorText, findBranch, sameInstant, sameName } from './patient-data-import.utils';

@Injectable({ providedIn: 'root' })
export class PatientDataImportScheduleRestorer {
  private readonly appointmentService = inject(AppointmentService);
  private readonly visitService = inject(VisitService);

  async restore(
    entry: PatientDataExportEntry,
    patient: PatientResponse,
    branches: Branch[],
    doctorsByBranch: Map<string, DoctorResponse[]>,
    result: PatientDataImportResult,
  ): Promise<void> {
    const appointmentIds = await this.restoreAppointments(entry, patient, branches, doctorsByBranch, result);
    await this.restoreVisits(entry, patient, branches, doctorsByBranch, appointmentIds, result);
  }

  private async restoreAppointments(
    entry: PatientDataExportEntry,
    patient: PatientResponse,
    branches: Branch[],
    doctorsByBranch: Map<string, DoctorResponse[]>,
    result: PatientDataImportResult,
  ): Promise<Map<string, string>> {
    const sourceToTarget = new Map<string, string>();
    let existing: AppointmentResponse[] = [];
    try {
      existing = await firstValueFrom(this.appointmentService.getPatientAppointments(patient.patientId));
    } catch (error) {
      result.failures.push(`${patient.name}: nu s-au putut încărca programările existente: ${errorText(error)}`);
    }

    for (const appointment of entry.appointments) {
      const branch = findBranch(branches, appointment.branchName);
      const doctor = branch && doctorsByBranch.get(branch.branchId)?.find((candidate) =>
        sameName(candidate.name, appointment.employee.name) &&
        sameName(candidate.surname, appointment.employee.surname),
      );
      if (!branch || !doctor) {
        result.failures.push(`${patient.name}: programarea din ${appointment.appointmentDate} nu a putut fi asociată unei filiale și unui medic atribuit.`);
        continue;
      }

      const match = existing.find((candidate) =>
        sameInstant(candidate.appointmentDate, appointment.appointmentDate) &&
        candidate.durationMinutes === appointment.durationMinutes &&
        candidate.employee.name === doctor.name && candidate.employee.surname === doctor.surname,
      );
      if (match) {
        sourceToTarget.set(appointment.appointmentId, match.appointmentId);
        result.appointments++;
        continue;
      }

      const request: CreateAppointmentRequest = {
        branchId: branch.branchId,
        patientId: patient.patientId,
        userId: doctor.doctorId,
        appointmentDate: appointment.appointmentDate,
        durationMinutes: appointment.durationMinutes,
        ...(appointment.description != null ? { description: appointment.description } : {}),
        ...(appointment.notes != null ? { notes: appointment.notes } : {}),
      };
      try {
        const created = await firstValueFrom(this.appointmentService.createAppointment(request));
        existing.push(created);
        sourceToTarget.set(appointment.appointmentId, created.appointmentId);
        result.appointments++;
      } catch (error) {
        result.failures.push(`${patient.name}: appointment ${appointment.appointmentDate} failed: ${errorText(error)}`);
      }
    }
    return sourceToTarget;
  }

  private async restoreVisits(
    entry: PatientDataExportEntry,
    patient: PatientResponse,
    branches: Branch[],
    doctorsByBranch: Map<string, DoctorResponse[]>,
    appointmentIds: Map<string, string>,
    result: PatientDataImportResult,
  ): Promise<void> {
    let existing: VisitResponse[] = [];
    try {
      existing = await firstValueFrom(this.visitService.getPatientVisits(patient.patientId));
    } catch (error) {
      result.failures.push(`${patient.name}: nu s-au putut încărca vizitele existente: ${errorText(error)}`);
      return;
    }

    for (const visit of entry.visits) {
      const targetAppointmentId = visit.appointmentId ? appointmentIds.get(visit.appointmentId) : undefined;
      if (visit.appointmentId && !targetAppointmentId) {
        result.failures.push(`${patient.name}: vizita din ${visit.visitDate} a fost omisă deoarece programarea nu a putut fi importată.`);
        continue;
      }

      const match = existing.find((candidate) =>
        (targetAppointmentId && candidate.appointmentId === targetAppointmentId) ||
        (!targetAppointmentId && !candidate.appointmentId &&
          sameInstant(candidate.visitDate, visit.visitDate) &&
          candidate.durationMinutes === visit.durationMinutes),
      );
      if (match) {
        result.visits++;
        continue;
      }

      const branch = findBranch(branches, visit.branchName);
      const doctor = branch && doctorsByBranch.get(branch.branchId)?.find((candidate) =>
        sameName(candidate.name, visit.doctorName) &&
        sameName(candidate.surname, visit.doctorSurname),
      );
      if (!branch || !doctor) {
        result.failures.push(`${patient.name}: vizita din ${visit.visitDate} nu a putut fi asociată unei filiale și unui medic atribuit.`);
        continue;
      }

      const request: CreateVisitRequest = {
        branchId: branch.branchId,
        patientId: patient.patientId,
        doctorId: doctor.doctorId,
        visitDate: visit.visitDate,
        durationMinutes: visit.durationMinutes,
        ...(targetAppointmentId ? { appointmentId: targetAppointmentId } : {}),
        ...(visit.description != null ? { description: visit.description } : {}),
        ...(visit.notes != null ? { notes: visit.notes } : {}),
      };
      try {
        existing.push(await firstValueFrom(this.visitService.createVisit(request)));
        result.visits++;
      } catch (error) {
        result.failures.push(`${patient.name}: visit ${visit.visitDate} failed: ${errorText(error)}`);
      }
    }
  }
}
