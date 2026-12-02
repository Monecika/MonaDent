import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Branch } from '../models/branch';
import { CreatePatientRequest, PatientResponse } from '../models/patient';
import { DoctorResponse } from '../models/user';
import { BranchService } from './branch-service';
import { PatientService } from './patient-service';
import { UserService } from './user-service';
import { PatientDataExportEntry } from './patient-data-export-service';
import { PatientDataImportResult } from './patient-data-import.models';
import { PatientDataImportToothRestorer } from './patient-data-import-tooth-restorer';
import { PatientDataImportScheduleRestorer } from './patient-data-import-schedule-restorer';
import {
  errorText,
  findBranch,
  samePatient,
} from './patient-data-import.utils';

@Injectable({ providedIn: 'root' })
export class PatientDataImportService {
  private readonly patientService = inject(PatientService);
  private readonly toothRestorer = inject(PatientDataImportToothRestorer);
  private readonly scheduleRestorer = inject(PatientDataImportScheduleRestorer);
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
          diagnosis: sourcePatient.diagnosis ?? '',
          complaints: sourcePatient.complaints ?? '',
          medicalHistory: sourcePatient.medicalHistory ?? '',
          currentIllness: sourcePatient.currentIllness ?? '',
          objectiveExam: sourcePatient.objectiveExam ?? '',
          oralCavityExam: sourcePatient.oralCavityExam ?? '',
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

      await this.scheduleRestorer.restore(entry, patient, branches, doctorsByBranch, result);
      await this.toothRestorer.restore(entry, patient, result);
    }
    return result;
  }

}
