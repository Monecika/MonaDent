import { MobilityGrade, PatientToothHistoryResponse, ToothFinding, ToothType } from '../../../../../core/models/patient-tooth';

const FINDING_LABELS: Record<ToothFinding, string> = {
  NOT_ASSESSED: 'Not assessed',
  HEALTHY: 'Healthy',
  CARIES: 'Caries',
  PULPITIS: 'Pulpitis',
  PERIODONTITIS: 'Periodontitis',
  PERIODONTAL_DISEASE: 'Periodontal disease',
  ROOT_PROBLEM: 'Root problem',
  FILLING: 'Filling',
  CROWN: 'Crown',
  IMPLANT: 'Implant',
  MISSING: 'Missing',
};

const EVENT_LABELS: Record<string, string> = {
  TOOTH_ADDED: 'Tooth added',
  TOOTH_REPLACED: 'Tooth replaced',
  TOOTH_UPDATED: 'Tooth updated',
};

export function historyEventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? 'Tooth updated';
}

export function historyValueLabel(value: string | null | undefined): string {
  if (!value) return '—';
  if (value in FINDING_LABELS) return FINDING_LABELS[value as ToothFinding];
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function historyToothTypeLabel(type: ToothType | null | undefined): string {
  if (!type) return 'Previous dentition';
  return type === 'PRIMARY' ? 'Primary' : 'Permanent';
}

export function mobilityHistoryLabel(grade: MobilityGrade | null | undefined): string {
  const gradeName = grade ? ['I', 'II', 'III'][grade - 1] : null;
  return gradeName ? `Mobility — grade ${gradeName}` : 'No mobility';
}

export function historyEventDescription(event: PatientToothHistoryResponse): string {
  const type = historyToothTypeLabel(event.toothType);
  if (event.eventType === 'TOOTH_ADDED') {
    return `Tooth ${event.toothNumber} was added (${type}).`;
  }
  if (event.eventType === 'TOOTH_REPLACED') {
    return `Tooth ${event.previousToothNumber ?? event.toothNumber} (${historyToothTypeLabel(event.previousToothType)}) was replaced with tooth ${event.toothNumber} (${type}).`;
  }

  const changes: string[] = [];
  if (!sameValues(event.oldFindings, event.newFindings)) {
    changes.push(`Findings changed from ${event.oldFindings.map(historyValueLabel).join(', ')} to ${event.newFindings.map(historyValueLabel).join(', ')}.`);
  }
  if (event.oldMobilityGrade !== event.newMobilityGrade) {
    changes.push(`Mobility changed from ${mobilityHistoryLabel(event.oldMobilityGrade)} to ${mobilityHistoryLabel(event.newMobilityGrade)}.`);
  }
  return changes.length ? changes.join(' ') : 'Notes were updated.';
}

export function historyEventDescriptionHtml(event: PatientToothHistoryResponse): string {
  const changes: string[] = [];
  if (!sameValues(event.oldFindings, event.newFindings)) {
    changes.push(boldChange(
      'Findings changed from {old} to {new}.',
      event.oldFindings.map(historyValueLabel).join(', '),
      event.newFindings.map(historyValueLabel).join(', '),
    ));
  }
  if (event.oldMobilityGrade !== event.newMobilityGrade) {
    changes.push(boldChange(
      'Mobility changed from {old} to {new}.',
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
