import { MobilityGrade, PatientToothHistoryResponse, ToothFinding, ToothType } from '../../../../core/models/patient-tooth';

const FINDING_LABELS: Record<ToothFinding, string> = {
  NOT_ASSESSED: 'Neevaluat',
  HEALTHY: 'Sănătos',
  CARIES: 'Carie',
  PULPITIS: 'Pulpită',
  PERIODONTITIS: 'Periodontită',
  PERIODONTAL_DISEASE: 'Boală parodontală',
  ROOT_PROBLEM: 'Afectare radiculară (termen vechi; necesită clarificare)',
  TRAUMA: 'Traumă',
  FILLING: 'Plombă',
  CROWN: 'Coroană',
  IMPLANT: 'Implant',
  MISSING: 'Lipsește',
};

const EVENT_LABELS: Record<string, string> = {
  TOOTH_ADDED: 'Dinte adăugat',
  TOOTH_REPLACED: 'Dinte înlocuit',
  TOOTH_UPDATED: 'Dinte actualizat',
  VISIT_DIAGNOSIS_RECORDED: 'Diagnostic din vizită',
  VISIT_RESTORATION_RECORDED: 'Restaurare din vizită',
};

export function historyEventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? 'Modificare a dintelui';
}

export function historyValueLabel(value: string | null | undefined): string {
  if (!value) return '—';
  if (value in FINDING_LABELS) return FINDING_LABELS[value as ToothFinding];
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function historyToothTypeLabel(type: ToothType | null | undefined): string {
  if (!type) return 'Dentiție anterioară';
  return type === 'PRIMARY' ? 'Temporar' : 'Permanent';
}

export function mobilityHistoryLabel(grade: MobilityGrade | null | undefined): string {
  const gradeName = grade ? ['I', 'II', 'III'][grade - 1] : null;
  return gradeName ? `Mobilitate — gradul ${gradeName}` : 'Fără mobilitate';
}

export function historyEventDescription(event: PatientToothHistoryResponse): string {
  const type = historyToothTypeLabel(event.toothType);
  if (event.eventType === 'TOOTH_ADDED') {
    return `A fost adăugat dintele ${event.toothNumber} (${type}).`;
  }
  if (event.eventType === 'TOOTH_REPLACED') {
    return `Dintele ${event.previousToothNumber ?? event.toothNumber} (${historyToothTypeLabel(event.previousToothType)}) a fost înlocuit cu dintele ${event.toothNumber} (${type}).`;
  }

  const changes: string[] = [];
  if (!sameValues(event.oldConditions, event.newConditions)) {
    changes.push(`Diagnosticele și starea clinică s-au schimbat din ${event.oldConditions.map(historyValueLabel).join(', ')} în ${event.newConditions.map(historyValueLabel).join(', ')}.`);
  }
  if (!sameValues(event.oldRestorations, event.newRestorations)) {
    changes.push(`Restaurările s-au schimbat din ${event.oldRestorations.map(historyValueLabel).join(', ') || '—'} în ${event.newRestorations.map(historyValueLabel).join(', ') || '—'}.`);
  }
  if (!changes.length && !sameValues(event.oldFindings, event.newFindings)) {
    changes.push(`Constatările s-au schimbat din ${event.oldFindings.map(historyValueLabel).join(', ')} în ${event.newFindings.map(historyValueLabel).join(', ')}.`);
  }
  if (event.oldMobilityGrade !== event.newMobilityGrade) {
    changes.push(`Mobilitatea s-a schimbat din ${mobilityHistoryLabel(event.oldMobilityGrade)} în ${mobilityHistoryLabel(event.newMobilityGrade)}.`);
  }
  return changes.length ? changes.join(' ') : 'Notele au fost actualizate.';
}

export function historyEventDescriptionHtml(event: PatientToothHistoryResponse): string {
  const changes: string[] = [];
  if (!sameValues(event.oldConditions, event.newConditions)) {
    changes.push(boldChange(
      'Diagnosticele și starea clinică s-au schimbat din {old} în {new}.',
      event.oldConditions.map(historyValueLabel).join(', '),
      event.newConditions.map(historyValueLabel).join(', '),
    ));
  }
  if (!sameValues(event.oldRestorations, event.newRestorations)) {
    changes.push(boldChange(
      'Restaurările s-au schimbat din {old} în {new}.',
      event.oldRestorations.map(historyValueLabel).join(', ') || '—',
      event.newRestorations.map(historyValueLabel).join(', ') || '—',
    ));
  }
  if (!changes.length && !sameValues(event.oldFindings, event.newFindings)) {
    changes.push(boldChange(
      'Constatările s-au schimbat din {old} în {new}.',
      event.oldFindings.map(historyValueLabel).join(', '),
      event.newFindings.map(historyValueLabel).join(', '),
    ));
  }
  if (event.oldMobilityGrade !== event.newMobilityGrade) {
    changes.push(boldChange(
      'Mobilitatea s-a schimbat din {old} în {new}.',
      mobilityHistoryLabel(event.oldMobilityGrade),
      mobilityHistoryLabel(event.newMobilityGrade),
    ));
  }
  return changes.length ? changes.join('<br>') : escapeHtml(historyEventDescription(event));
}

function sameValues(first: string[], second: string[]): boolean {
  if (first.length !== second.length) return false;
  const firstSorted = [...first].sort();
  const secondSorted = [...second].sort();
  return firstSorted.every((value, index) => value === secondSorted[index]);
}

function boldChange(template: string, oldValue: string, newValue: string): string {
  return template
    .replace('{old}', `<strong>${escapeHtml(oldValue)}</strong>`)
    .replace('{new}', `<strong>${escapeHtml(newValue)}</strong>`);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}
