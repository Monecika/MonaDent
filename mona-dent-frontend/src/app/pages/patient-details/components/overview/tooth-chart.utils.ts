import {
  MobilityGrade,
  PatientToothResponse,
  ToothCondition,
  ToothFinding,
  ToothRestoration,
  ToothType,
} from '../../../../core/models/patient-tooth';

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
  conditions: ToothCondition[];
  restorations: ToothRestoration[];
  mobilityGrade: MobilityGrade | null;
  notes: string;
}

export interface ToothOption {
  number: number;
  type: ToothType;
  replacesToothNumber: number | null;
}

export function toToothRecord(tooth: PatientToothResponse): ToothRecord {
  const quadrant = Math.floor(tooth.toothNumber / 10);
  const legacyConditions = (tooth.findings ?? ['NOT_ASSESSED']).filter(
    (finding): finding is ToothCondition => !['FILLING', 'CROWN', 'IMPLANT'].includes(finding),
  );
  const currentConditions = tooth.conditions ?? [];
  const currentConditionIsOnlyDefault = currentConditions.length === 1 && currentConditions[0] === 'NOT_ASSESSED';
  const legacyHasAssessment = legacyConditions.some((finding) => finding !== 'NOT_ASSESSED');
  const currentRestorations = tooth.restorations ?? [];
  const legacyRestorations = (tooth.findings ?? []).filter((finding): finding is ToothRestoration =>
    ['FILLING', 'CROWN', 'IMPLANT'].includes(finding),
  );
  return {
    toothId: tooth.toothId,
    number: tooth.toothNumber,
    arch: [1, 2, 5, 6].includes(quadrant) ? 'upper' : 'lower',
    type: tooth.toothType,
    kind: toothKind(tooth.toothNumber % 10, tooth.toothType),
    // Older clients may have updated only `findings`; do not let the new
    // default NOT_ASSESSED value hide a real legacy condition.
    conditions: currentConditionIsOnlyDefault && legacyHasAssessment
      ? [...legacyConditions]
      : currentConditions.length ? [...currentConditions] : [...legacyConditions],
    restorations: currentRestorations.length ? [...currentRestorations] : [...legacyRestorations],
    mobilityGrade: tooth.mobilityGrade ?? null,
    notes: tooth.notes ?? '',
  };
}

export function teethInArch(records: ToothRecord[], arch: ToothArch): ToothRecord[] {
  return records
    .filter((tooth) => tooth.arch === arch)
    .sort((first, second) => {
      const sideDifference = Number(isRightSide(first)) - Number(isRightSide(second));
      if (sideDifference !== 0) return -sideDifference;

      const positionDifference = (first.number % 10) - (second.number % 10);
      const sameOrdering = isRightSide(first) ? -positionDifference : positionDifference;
      if (sameOrdering !== 0) return sameOrdering;

      return first.type.localeCompare(second.type);
    });
}

export function isMidline(tooth: Tooth, previousTooth?: Tooth): boolean {
  return previousTooth !== undefined && isRightSide(tooth) !== isRightSide(previousTooth);
}

export function toothOptions(records: ToothRecord[], type: ToothType): ToothOption[] {
  const quadrants = type === 'PERMANENT' ? [1, 2, 3, 4] : [5, 6, 7, 8];
  const lastPosition = type === 'PERMANENT' ? 8 : 5;
  const byNumber = new Map(records.map((record) => [record.number, record]));

  return quadrants.flatMap((quadrant) =>
    Array.from({ length: lastPosition }, (_, index) => {
      const number = quadrant * 10 + index + 1;
      if (byNumber.has(number)) return null;

      const replacement = records.find((record) => sameToothPosition(record.number, number));
      return { number, type, replacesToothNumber: replacement?.number ?? null };
    }).filter((option): option is ToothOption => option !== null),
  );
}

export function sameToothPosition(firstNumber: number, secondNumber: number): boolean {
  const firstQuadrant = Math.floor(firstNumber / 10);
  const secondQuadrant = Math.floor(secondNumber / 10);
  const firstPermanentQuadrant = firstQuadrant >= 5 ? firstQuadrant - 4 : firstQuadrant;
  const secondPermanentQuadrant = secondQuadrant >= 5 ? secondQuadrant - 4 : secondQuadrant;

  return firstPermanentQuadrant === secondPermanentQuadrant && firstNumber % 10 === secondNumber % 10;
}

function isRightSide(tooth: Tooth): boolean {
  const quadrant = Math.floor(tooth.number / 10);
  return tooth.arch === 'upper'
    ? quadrant === 1 || quadrant === 5
    : quadrant === 4 || quadrant === 8;
}

function toothKind(position: number, type: ToothType): ToothKind {
  if (position <= 2) return 'incisor';
  if (position === 3) return 'canine';
  if (type === 'PERMANENT' && position <= 5) return 'premolar';
  return 'molar';
}
