import { MobilityGrade, ToothFinding, ToothType } from '../../../../../core/models/patient-tooth';

export type ToothArch = 'upper' | 'lower';
export type ToothKind = 'molar' | 'premolar' | 'canine' | 'incisor';

export interface Tooth {
  number: number;
  arch: ToothArch;
  type: ToothType;
  kind: ToothKind;
}

export interface ToothRecord extends Tooth {
  toothId: string;
  findings: ToothFinding[];
  mobilityGrade: MobilityGrade | null;
  notes: string;
}

export interface ToothOption {
  number: number;
  type: ToothType;
  replacesToothNumber: number | null;
}
