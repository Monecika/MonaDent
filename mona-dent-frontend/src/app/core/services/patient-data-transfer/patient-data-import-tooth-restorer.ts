import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PatientResponse } from '../../models/patient';
import { PatientToothResponse } from '../../models/patient-tooth';
import { PatientDataExportEntry } from '../../models/patient-data-export';
import { PatientDataImportResult } from '../../models/patient-data-import';
import { errorText, parseToothFindings, toothHistoryKey } from './patient-data-import.utils';
import { PatientToothService } from '../patient-tooth-service';

@Injectable({ providedIn: 'root' })
export class PatientDataImportToothRestorer {
  private readonly toothService = inject(PatientToothService);

  async restore(
    entry: PatientDataExportEntry,
    patient: PatientResponse,
    result: PatientDataImportResult,
  ): Promise<void> {
    try {
      let targetTeeth = await firstValueFrom(this.toothService.getPatientTeeth(patient.patientId));
      const sourceToothById = new Map(entry.teeth.map((tooth) => [tooth.toothId, tooth]));
      for (const sourceTooth of entry.teeth) {
        let target = targetTeeth.find((tooth) =>
          tooth.toothNumber === sourceTooth.toothNumber && tooth.toothType === sourceTooth.toothType,
        );
        if (!target) {
          try {
            target = await firstValueFrom(this.toothService.addPatientTooth(patient.patientId, {
              toothNumber: sourceTooth.toothNumber,
              toothType: sourceTooth.toothType,
              findings: ['NOT_ASSESSED'],
            }));
            targetTeeth = [...targetTeeth.filter((tooth) => tooth.toothNumber !== sourceTooth.toothNumber), target];
          } catch (error) {
            result.failures.push(`${patient.name}: tooth ${sourceTooth.toothNumber} failed: ${errorText(error)}`);
          }
        }
      }

      const targetByPosition = new Map(targetTeeth.map((tooth) => [`${tooth.toothNumber}:${tooth.toothType}`, tooth]));
      const sourceIdToTarget = new Map<string, PatientToothResponse>();
      for (const sourceTooth of entry.teeth) {
        const target = targetByPosition.get(`${sourceTooth.toothNumber}:${sourceTooth.toothType}`);
        if (target) sourceIdToTarget.set(sourceTooth.toothId, target);
      }

      const targetHistory = await firstValueFrom(this.toothService.getPatientToothHistory(patient.patientId));
      const seenEvents = new Map<string, number>();
      targetHistory.forEach((event) => {
        const key = toothHistoryKey(event);
        seenEvents.set(key, (seenEvents.get(key) ?? 0) + 1);
      });
      const importedEvents = [...entry.toothHistory].sort((a, b) =>
        (a.changedAt ?? '').localeCompare(b.changedAt ?? ''),
      );
      for (const event of importedEvents) {
        const key = toothHistoryKey(event);
        const count = seenEvents.get(key) ?? 0;
        if (count) {
          seenEvents.set(key, count - 1);
          result.historyEvents++;
          continue;
        }
        const sourceTooth = sourceToothById.get(event.patientToothId);
        const target = sourceTooth
          ? sourceIdToTarget.get(sourceTooth.toothId)
          : targetByPosition.get(`${event.toothNumber}:${event.toothType}`);
        if (!target) {
          result.failures.push(`${patient.name}: istoricul dintelui ${event.toothNumber} nu a putut fi asociat.`);
          continue;
        }
        const findings = parseToothFindings(event.newFindings);
        if (!findings?.length) {
          result.failures.push(`${patient.name}: unsupported clinical findings in history for tooth ${event.toothNumber}.`);
          continue;
        }
        try {
          const updated = await firstValueFrom(this.toothService.updatePatientTooth(patient.patientId, target.toothId, {
            findings,
            mobilityGrade: event.newMobilityGrade ?? null,
            notes: event.notes ?? null,
          }));
          if (sourceTooth) sourceIdToTarget.set(sourceTooth.toothId, updated);
          targetByPosition.set(`${updated.toothNumber}:${updated.toothType}`, updated);
          seenEvents.set(key, 1);
          result.historyEvents++;
        } catch (error) {
          result.failures.push(`${patient.name}: history for tooth ${event.toothNumber} failed: ${errorText(error)}`);
        }
      }

      for (const sourceTooth of entry.teeth) {
        const target = targetByPosition.get(`${sourceTooth.toothNumber}:${sourceTooth.toothType}`);
        if (!target) continue;
        if (sameToothState(target, sourceTooth)) {
          result.teeth++;
          continue;
        }
        try {
          const updated = await firstValueFrom(this.toothService.updatePatientTooth(patient.patientId, target.toothId, {
            findings: sourceTooth.findings,
            mobilityGrade: sourceTooth.mobilityGrade ?? null,
            notes: sourceTooth.notes ?? null,
          }));
          targetByPosition.set(`${updated.toothNumber}:${updated.toothType}`, updated);
          result.teeth++;
        } catch (error) {
          result.failures.push(`${patient.name}: clinical findings for tooth ${sourceTooth.toothNumber} failed: ${errorText(error)}`);
        }
      }
    } catch (error) {
      result.failures.push(`${patient.name}: could not restore the dental chart: ${errorText(error)}`);
    }
  }
}

function sameToothState(
  target: PatientToothResponse,
  source: PatientDataExportEntry['teeth'][number],
): boolean {
  return target.findings.length === source.findings.length &&
    target.findings.every((finding, index) => finding === source.findings[index]) &&
    (target.mobilityGrade ?? null) === (source.mobilityGrade ?? null) &&
    (target.notes ?? null) === (source.notes ?? null);
}
