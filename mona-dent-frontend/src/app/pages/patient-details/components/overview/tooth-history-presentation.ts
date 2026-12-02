import { MobilityGrade, PatientToothHistoryResponse, ToothFinding, ToothType } from '../../../../core/models/patient-tooth';

const FINDING_LABELS: Record<ToothFinding, string> = {
  NOT_ASSESSED: 'Neevaluat',
  HEALTHY: 'Sănătos',
  CARIES: 'Carie',
  PULPITIS: 'Pulpită',
  PERIODONTITIS: 'Periodontită',
  PERIODONTAL_DISEASE: 'Parodontoză',
  ROOT_PROBLEM: 'Problemă la rădăcină',
  FILLING: 'Plombă',
  CROWN: 'Coroană',
  IMPLANT: 'Implant',
  MISSING: 'Lipsește',
};

const EVENT_LABELS: Record<string, string> = {
  TOOTH_ADDED: 'Dinte adăugat',
  TOOTH_REPLACED: 'Dinte înlocuit',
  TOOTH_UPDATED: 'Dinte actualizat',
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
  if (!sameValues(event.oldFindings, event.newFindings)) {
    changes.push(`Constatările s-au schimbat din ${event.oldFindings.map(historyValueLabel).join(', ')} în ${event.newFindings.map(historyValueLabel).join(', ')}.`);
  }
  if (event.oldMobilityGrade !== event.newMobilityGrade) {
    changes.push(`Mobilitatea s-a schimbat din ${mobilityHistoryLabel(event.oldMobilityGrade)} în ${mobilityHistoryLabel(event.newMobilityGrade)}.`);
  }
  return changes.length ? changes.join(' ') : 'Notele au fost actualizate.';
}

export function historyEventDescriptionHtml(event: PatientToothHistoryResponse): string {
  const changes: string[] = [];
  if (!sameValues(event.oldFindings, event.newFindings)) {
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
  return first.length === second.length && first.every((value, index) => value === second[index]);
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
