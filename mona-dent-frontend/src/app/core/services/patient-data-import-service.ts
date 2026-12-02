import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppointmentResponse, CreateAppointmentRequest } from '../models/Appointment';
import { Branch } from '../models/Branch';
import { CreatePatientRequest, PatientResponse } from '../models/Patient';
import { DoctorResponse } from '../models/User';
import { CreateVisitRequest, VisitResponse } from '../models/Visit';
import { AppointmentService } from './appointment-service';
import { BranchService } from './branch-service';
import { PatientService } from './patient-service';
import { UserService } from './user-service';
import { VisitService } from './visit-service';
import { PatientDataExportEntry } from './patient-data-export-service';
import { PatientDataImportResult } from './patient-data-import.models';
import { PatientDataImportToothRestorer } from './patient-data-import-tooth-restorer';
import {
  errorText,
  findBranch,
  sameInstant,
  sameName,
  samePatient,
} from './patient-data-import.utils';

@Injectable({ providedIn: 'root' })
export class PatientDataImportService {
  private readonly patientService = inject(PatientService);
  private readonly appointmentService = inject(AppointmentService);
  private readonly visitService = inject(VisitService);
  private readonly toothRestorer = inject(PatientDataImportToothRestorer);
  private readonly branchService = inject(BranchService);
  private readonly userService = inject(UserService);

  async import(entries: PatientDataExportEntry[]): Promise<PatientDataImportResult> {
    const result: PatientDataImportResult = {
      profilesCreated: 0,
      profilesReused: 0,
      appointments: 0,
      visits: 0,
      teeth: 0,
      historyEvents: 0,
      filesNotRestored: entries.reduce((total, entry) => total + entry.files.length, 0),
      failures: [],
    };
    const existingPatients = await firstValueFrom(this.patientService.getPatients());
    const branches = await firstValueFrom(this.branchService.assignedBranches());
    const doctorsByBranch = new Map<string, DoctorResponse[]>();
    await Promise.all(branches.map(async (branch) => {
      try {
        doctorsByBranch.set(branch.branchId, await firstValueFrom(this.userService.getDoctors(branch.branchId)));
      } catch (error) {
        result.failures.push(`Nu s-au putut încărca medicii pentru filiala ${branch.name}: ${errorText(error)}`);
      }
    }));

    for (const entry of entries) {
      const sourcePatient = entry.patient;
      let patient = existingPatients.find((candidate) => samePatient(candidate, sourcePatient));
      if (patient) {
        result.profilesReused++;
      } else {
        if (!sourcePatient.gender || !sourcePatient.homeAddress?.trim()) {
          result.failures.push(
            `Nu s-a putut importa pacientul ${sourcePatient.name} ${sourcePatient.surname}: exportul nu conține sexul și adresa la domiciliu necesare pentru crearea unui pacient nou.`,
          );
          continue;
        }
        const profileRequest: CreatePatientRequest = {
          name: sourcePatient.name,
          surname: sourcePatient.surname,
          dateOfBirth: sourcePatient.dateOfBirth,
          gender: sourcePatient.gender,
          homeAddress: sourcePatient.homeAddress,
          allergies: sourcePatient.allergies ?? '',
          diseases: sourcePatient.diseases ?? '',
          profession: sourcePatient.profession ?? '',
          phone: sourcePatient.phone,
        };
        try {
          patient = await firstValueFrom(this.patientService.createPatient(profileRequest));
          existingPatients.push(patient);
          result.profilesCreated++;
        } catch (error) {
          result.failures.push(`Nu s-a putut importa pacientul ${sourcePatient.name} ${sourcePatient.surname}: ${errorText(error)}`);
          continue;
        }
      }

      const appointmentIds = await this.restoreAppointments(entry, patient, branches, doctorsByBranch, result);
      await this.restoreVisits(entry, patient, branches, doctorsByBranch, appointmentIds, result);
      await this.toothRestorer.restore(entry, patient, result);
    }
    return result;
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
