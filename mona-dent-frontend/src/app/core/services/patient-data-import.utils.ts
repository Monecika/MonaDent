import { Branch } from '../models/branch';
import { PatientResponse } from '../models/patient';
import { PatientToothHistoryResponse, ToothFinding } from '../models/patient-tooth';

export function samePatient(patient: PatientResponse, source: PatientResponse): boolean {
  return sameName(patient.name, source.name) && sameName(patient.surname, source.surname) &&
    patient.dateOfBirth === source.dateOfBirth && patient.phone.trim() === source.phone.trim() &&
    (!source.gender || !patient.gender || patient.gender === source.gender) &&
    (!source.homeAddress?.trim() || !patient.homeAddress?.trim() ||
      sameName(patient.homeAddress, source.homeAddress));
}

export function sameName(first: string, second: string): boolean {
  return first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase();
}

export function sameInstant(first: string, second: string): boolean {
  return new Date(first).getTime() === new Date(second).getTime();
}

export function findBranch(branches: Branch[], name: string): Branch | undefined {
  return branches.find((branch) => sameName(branch.name, name));
}

export function toothHistoryKey(
  event: Pick<PatientToothHistoryResponse,
    'toothNumber' | 'toothType' | 'oldFindings' | 'newFindings' | 'oldMobilityGrade' | 'newMobilityGrade' | 'notes'>,
): string {
  return [event.toothNumber, event.toothType, event.oldFindings.join(','), event.newFindings.join(','),
    event.oldMobilityGrade ?? '', event.newMobilityGrade ?? '', event.notes ?? ''].join('|');
}

const TOOTH_FINDINGS = new Set<ToothFinding>([
  'NOT_ASSESSED', 'HEALTHY', 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE',
  'ROOT_PROBLEM', 'TRAUMA', 'FILLING', 'CROWN', 'IMPLANT', 'MISSING',
]);

export function parseToothFindings(values: string[]): ToothFinding[] | null {
  const normalized = [...new Set(values.map((value) => value === 'EXTRACTED' ? 'MISSING' : value))];
  return normalized.every((value) => TOOTH_FINDINGS.has(value as ToothFinding))
    ? normalized as ToothFinding[]
    : null;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}
