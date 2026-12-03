import { Injectable } from '@angular/core';
import { PatientResponse } from '../models/patient';
import { PatientToothHistoryResponse, PatientToothResponse } from '../models/patient-tooth';
import { VisitDiagnosis, VisitProcedure, VisitResponse } from '../models/visit';
import { OrganizationSettings } from '../models/organization';

const labels: Record<string, string> = {
    title: 'Fișă medicală', generated: 'Generată la', patientInfo: 'Date pacient', fullName: 'Nume complet',
    gender: 'Sex', homeAddress: 'Adresa la domiciliu', profession: 'Profesia',
    diseases: 'Boli / afecțiuni', phone: 'Telefon', patientId: 'Cod pacient',
    visits: 'Vizite și tratamente',
    noVisits: 'Nu există vizite în această perioadă.', doctor: 'Medic', date: 'Data', duration: 'Durată', status: 'Stare',
    noTeeth: 'Nu sunt înregistrați dinți pentru acest pacient.',
    treatment: 'Tratament / procedură', notes: 'Note', currentTeeth: 'Starea curentă a dinților', tooth: 'Dinte',
    history: 'Istoricul modificărilor dentare în perioadă', noHistory: 'Nu există modificări dentare în această perioadă.',
    change: 'Modificare', from: 'din', to: 'în', notAssessed: 'Neevaluat', healthy: 'Sănătos',
    caries: 'Carie', pulpitis: 'Pulpită', periodontitis: 'Periodontită', periodontalDisease: 'Boală parodontală',
    rootProblem: 'Afectare radiculară', trauma: 'Traumă', filling: 'Plombat', implant: 'Implant', crown: 'Coroană', missing: 'Lipsește', primary: 'Temporar', permanent: 'Permanent',
    scheduled: 'Programată', inProgress: 'În desfășurare', completed: 'Finalizată', cancelled: 'Anulată', noShow: 'Neprezentare',
    findingsChange: 'Constatări: {old} → {new}.', mobilityChange: 'Mobilitate: {old} → {new}.',
    toothAdded: 'A fost adăugat dintele {type} {number}.',
    toothReplaced: 'Dintele {oldNumber} ({oldType}) a fost înlocuit cu dintele {newNumber} ({newType}).',
    notesUpdated: 'Notele au fost actualizate.',
    recordUpdated: 'Fișa dintelui a fost actualizată.',
    healthyMark: 'Sănătos', problemMark: 'Problemă', missingMark: 'Lipsește',
    legend: '⚠ Problemă · ✓ Sănătos · × Lipsă',
    minutes: 'min',
  };

@Injectable({ providedIn: 'root' })
export class PatientMedicalRecordPdfService {
  writeVisitPrintView(
    printWindow: Window,
    patient: PatientResponse,
    organization: OrganizationSettings,
    visit: VisitResponse,
    diagnoses: VisitDiagnosis[],
    procedures: VisitProcedure[],
    treatmentPlan: import('../models/visit').TreatmentPlanItem[],
    toothAssessments: import('../models/visit').VisitToothAssessment[],
  ): void {
    const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]!);
    const date = (value: string) => {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
    };
    const diagnosisRows = diagnoses.map((item) => `<article><h3>${escape(item.diagnosisName)}${item.toothNumber ? ` · dintele ${item.toothNumber}` : ''}</h3><p>${escape([item.diagnosisCode, item.classificationSystem, item.classification, item.affectedArea].filter(Boolean).join(' · ') || 'Diagnostic / constatare')}</p>${item.toothCondition ? `<p>Starea dintelui: ${escape(item.toothCondition)}</p>` : ''}${item.notes ? `<p>${escape(item.notes)}</p>` : ''}<small>${item.clinicalStatus === 'RESOLVED' ? 'Rezolvat' : 'Activ'} · ${escape(item.diagnosedByName)} · ${escape(date(item.diagnosedAt))}${item.resolvedAt ? ` · rezolvat la ${escape(date(item.resolvedAt))} de ${escape(item.resolvedByName)}` : ''}</small></article>`).join('');
    const procedureRows = procedures.map((item) => `<article><h3>${escape(item.procedureName)}${item.toothNumber ? ` · dintele ${item.toothNumber}` : ''}</h3><p>${escape([item.affectedArea, item.materials, item.resultingRestoration].filter(Boolean).join(' · ') || 'Procedură efectuată')}</p>${item.outcome || item.notes ? `<p>${escape(item.outcome || item.notes)}</p>` : ''}<small>Efectuată de ${escape(item.performedByName)} · ${escape(date(item.performedAt))}</small></article>`).join('');
    const planRows = treatmentPlan.map((item) => `<article><h3>${escape(item.name)}${item.toothNumber ? ` · dintele ${item.toothNumber}` : ''}</h3><p>${escape([item.category, item.affectedArea, item.priority, item.status].filter(Boolean).join(' · '))}</p>${item.notes ? `<p>${escape(item.notes)}</p>` : ''}</article>`).join('');
    const assessmentRows = toothAssessments.map((item) => `<article><h3>Dintele ${item.toothNumber} · examinat, fără constatare nouă</h3>${item.notes ? `<p>${escape(item.notes)}</p>` : ''}<small>Examinat de ${escape(item.assessedByName)} · ${escape(date(item.assessedAt))}</small></article>`).join('');
    const hasToothRecord = [...diagnoses, ...procedures, ...treatmentPlan].some((item) => item.toothNumber != null) || toothAssessments.length > 0;
    const section = (title: string, rows: string) => `<section><h2>${title}</h2>${rows || '<p class="empty">Nicio înregistrare pentru această vizită.</p>'}</section>`;
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="ro"><head><meta charset="utf-8"><title>Fișa vizitei - ${escape(patient.name)} ${escape(patient.surname)}</title><style>
      @page{size:A4;margin:16mm}*{box-sizing:border-box}body{color:#172033;font:11pt/1.5 Arial,sans-serif;margin:0}header{border-bottom:2px solid #315eea;padding-bottom:14px}h1{font-size:20pt;margin:20px 0 4px}h2{font-size:14pt;border-bottom:1px solid #cbd5e1;padding-bottom:5px;margin:24px 0 10px}h3{font-size:11pt;margin:0 0 5px}p{margin:4px 0}small,.empty{color:#59677b}article{border:1px solid #d5deed;border-radius:8px;padding:10px 12px;margin:8px 0;break-inside:avoid}.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 20px;margin-top:12px}.clinic{white-space:pre-wrap}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
      </style></head><body><header><strong>${escape(organization.name)} · IDNO ${escape(organization.idno)}</strong><h1>Fișa clinică a vizitei</h1><p>${escape(date(visit.visitDate))} · Dr. ${escape(visit.doctorName)} ${escape(visit.doctorSurname)}</p></header><div class="meta"><p><b>Pacient:</b> ${escape(patient.name)} ${escape(patient.surname)} · #${escape(patient.patientNumber)}</p><p><b>Durata:</b> ${visit.durationMinutes} min</p><p><b>Motivul vizitei:</b> ${escape(visit.description || '—')}</p><p><b>Starea vizitei:</b> ${visit.status === 'IN_PROGRESS' ? 'În desfășurare' : 'Finalizată'}</p></div>${visit.notes ? `<section><h2>Notele vizitei</h2><p class="clinic">${escape(visit.notes)}</p></section>` : ''}<p class="empty">${hasToothRecord ? '' : 'Niciun dinte nu a fost examinat sau asociat cu constatări în această vizită.'}</p>${section('Examinări dentare', assessmentRows)}${section('Diagnostice și constatări', diagnosisRows)}${section('Proceduri și tratamente efectuate', procedureRows)}${section('Planul stabilit în această vizită', planRows)}<script>window.addEventListener('load',function(){setTimeout(function(){window.focus();window.print()},250)});</script></body></html>`);
    printWindow.document.close();
  }

  writePrintView(
    printWindow: Window,
    patient: PatientResponse,
    organization: OrganizationSettings,
    visits: VisitResponse[],
    diagnoses: VisitDiagnosis[],
    procedures: VisitProcedure[],
    teeth: PatientToothResponse[],
    toothHistory: PatientToothHistoryResponse[],
    dateFrom: string,
    dateTo: string,
  ): void {
    const today = new Date();
    const lang = 'ro';
    const t = (key: string) => labels[key] ?? key;
    const legacyFinding = (status?: string, presenceStatus?: string): string[] => {
      if (presenceStatus === 'EXTRACTED' || presenceStatus === 'CONGENITALLY_MISSING') return ['MISSING'];
      const mapped: Record<string, string> = {
        NOT_ASSESSED: 'NOT_ASSESSED', HEALTHY: 'HEALTHY', CARIES_ACTIVE: 'CARIES', CARIES_TREATED: 'FILLING',
        ROOT_PROBLEM: 'ROOT_PROBLEM', ROOT_TREATED: 'FILLING', IMPLANT: 'IMPLANT', CROWN: 'CROWN',
        MISSING: 'MISSING', EXTRACTED: 'MISSING',
      };
      const finding = status ? mapped[status] : undefined;
      return finding ? [finding] : ['NOT_ASSESSED'];
    };
    const findingsForTooth = (tooth: PatientToothResponse): string[] => {
      const legacy = tooth as PatientToothResponse & { status?: string; presenceStatus?: string };
      return Array.isArray(tooth.findings)
        ? (tooth.findings as string[]).map((finding) => finding === 'EXTRACTED' ? 'MISSING' : finding)
        : legacyFinding(legacy.status, legacy.presenceStatus);
    };
    const historyFindings = (history: PatientToothHistoryResponse, side: 'old' | 'new'): string[] => {
      const legacy = history as PatientToothHistoryResponse & {
        oldStatus?: string; newStatus?: string; oldPresenceStatus?: string; newPresenceStatus?: string;
      };
      const values = side === 'old' ? history.oldFindings : history.newFindings;
      return Array.isArray(values)
        ? (values as string[]).map((finding) => finding === 'EXTRACTED' ? 'MISSING' : finding)
        : legacyFinding(
            side === 'old' ? legacy.oldStatus : legacy.newStatus,
            side === 'old' ? legacy.oldPresenceStatus : legacy.newPresenceStatus,
          );
    };
    const inRange = (value: string | undefined) => {
      if (!value) return false;
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) return false;
      const localDay = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
      return (!dateFrom || localDay >= dateFrom) && (!dateTo || localDay <= dateTo);
    };
    const date = (value: string) => {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
    };
    const day = (value: string) => {
      const parsed = new Date(`${value}T12:00:00`);
      return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium' }).format(parsed);
    };
    const safe = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]!);
    const visitList = visits.filter((item) => inRange(item.visitDate));
    const historyList = toothHistory.filter((item) => inRange(item.changedAt)).sort((a, b) =>
      (b.changedAt ?? '').localeCompare(a.changedAt ?? ''),
    );
    const statusLabel = (status: string) => t(({ NOT_ASSESSED: 'notAssessed', HEALTHY: 'healthy', CARIES: 'caries',
      PULPITIS: 'pulpitis', PERIODONTITIS: 'periodontitis', PERIODONTAL_DISEASE: 'periodontalDisease',
      ROOT_PROBLEM: 'rootProblem', TRAUMA: 'trauma', FILLING: 'filling', IMPLANT: 'implant', CROWN: 'crown',
      MISSING: 'missing',
      PRIMARY: 'primary', PERMANENT: 'permanent', SCHEDULED: 'scheduled', IN_PROGRESS: 'inProgress', COMPLETED: 'completed',
      CANCELLED: 'cancelled', NO_SHOW: 'noShow',
    } as Record<string, string>)[status] ?? status);
    const fill = (key: string, values: Record<string, string>) => Object.entries(values).reduce(
      (message, [name, value]) => message.replaceAll(`{${name}}`, value), t(key),
    );
    const toothIndicator = (findings: string[]): { mark: string; label: string; kind: string } => {
      if (findings.includes('MISSING')) {
        return { mark: '×', label: t('missingMark'), kind: 'missing' };
      }
      if (findings.some((finding) => ['CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA'].includes(finding))) {
        return { mark: '⚠', label: t('problemMark'), kind: 'problem' };
      }
      if (findings.includes('HEALTHY') || findings.includes('FILLING') || findings.includes('CROWN')) {
        return { mark: '✓', label: t('healthyMark'), kind: 'healthy' };
      }
      return { mark: '', label: '', kind: '' };
    };
    const isValidToothNumber = (number: number, toothType: PatientToothResponse['toothType']) => {
      const quadrant = Math.floor(number / 10);
      const position = number % 10;
      return Number.isInteger(number) && (toothType === 'PERMANENT'
        ? quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8
        : quadrant >= 5 && quadrant <= 8 && position >= 1 && position <= 5);
    };
    const validTeeth = teeth.filter((item) =>
      item.patientId === patient.patientId
      && isValidToothNumber(item.toothNumber, item.toothType),
    );
    const physicalPosition = (item: PatientToothResponse) => {
      const quadrant = Math.floor(item.toothNumber / 10);
      return `${quadrant > 4 ? quadrant - 4 : quadrant}:${item.toothNumber % 10}`;
    };
    const uniqueTeeth = validTeeth.filter((item) =>
      validTeeth.filter((candidate) => physicalPosition(candidate) === physicalPosition(item)).length === 1,
    );
    const isUpperTooth = (item: PatientToothResponse) => [1, 2, 5, 6].includes(Math.floor(item.toothNumber / 10));
    const isRightSideTooth = (item: PatientToothResponse) => {
      const quadrant = Math.floor(item.toothNumber / 10);
      return isUpperTooth(item) ? [1, 5].includes(quadrant) : [4, 8].includes(quadrant);
    };
    const sortArch = (arch: 'upper' | 'lower') => uniqueTeeth
      .filter((item) => (isUpperTooth(item) ? 'upper' : 'lower') === arch)
      .sort((a, b) => {
        const sideDifference = Number(isRightSideTooth(b)) - Number(isRightSideTooth(a));
        if (sideDifference) return sideDifference;
        const positionDifference = a.toothNumber % 10 - b.toothNumber % 10;
        return isRightSideTooth(a) ? -positionDifference : positionDifference;
      });
    const chartMarkFor = (item: PatientToothResponse) => {
      const findings = findingsForTooth(item);
      if (findings.includes('MISSING')) return 'L';
      const hasProblem = findings.some((finding) =>
        ['CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA'].includes(finding),
      );
      if (!hasProblem && findings.includes('NOT_ASSESSED')) {
        return '';
      }
      return findings
        .filter((finding) => !hasProblem || finding !== 'HEALTHY')
        .map((finding) => ({
          HEALTHY: '✓',
          CARIES: 'C', PULPITIS: 'P', PERIODONTITIS: 'Pt', PERIODONTAL_DISEASE: 'A', ROOT_PROBLEM: 'R', TRAUMA: 'T',
          FILLING: 'Pl', CROWN: 'Cr', IMPLANT: 'I',
        } as Record<string, string>)[finding] ?? '')
        .filter(Boolean)
        .join(' ');
    };
    const upperTeeth = sortArch('upper');
    const lowerTeeth = sortArch('lower');
    const toothCellHtml = (item: PatientToothResponse) =>
      `<div class="tooth-cell"><div class="tooth-number">${item.toothNumber}</div><div class="tooth-mark">${safe(chartMarkFor(item)) || '&nbsp;'}</div></div>`;
    const toothArchHtml = (archTeeth: PatientToothResponse[]) => archTeeth.length
      ? `<div class="tooth-arch" style="grid-template-columns:repeat(${archTeeth.length}, minmax(0, 1fr));width:${archTeeth.length * 38}px">${archTeeth.map(toothCellHtml).join('')}</div>`
      : '';
    const historyDescription = (item: PatientToothHistoryResponse): string => {
      if (item.eventType === 'TOOTH_ADDED') {
        return fill('toothAdded', { type: statusLabel(item.toothType), number: String(item.toothNumber) });
      }
      if (item.eventType === 'TOOTH_REPLACED') {
        return fill('toothReplaced', {
          oldType: statusLabel(item.previousToothType ?? ''),
          newType: statusLabel(item.toothType),
          typeOld: statusLabel(item.previousToothType ?? ''),
          typeNew: statusLabel(item.toothType),
          oldNumber: String(item.previousToothNumber ?? item.toothNumber),
          newNumber: String(item.toothNumber),
        });
      }
      const changes: string[] = [];
      const oldFindings = historyFindings(item, 'old');
      const newFindings = historyFindings(item, 'new');
      if (JSON.stringify(item.oldConditions) !== JSON.stringify(item.newConditions)) {
        changes.push(`Diagnostic/stare clinică: ${item.oldConditions.map(statusLabel).join(', ')} → ${item.newConditions.map(statusLabel).join(', ')}.`);
      }
      if (JSON.stringify(item.oldRestorations) !== JSON.stringify(item.newRestorations)) {
        changes.push(`Restaurări existente: ${item.oldRestorations.map(statusLabel).join(', ') || '—'} → ${item.newRestorations.map(statusLabel).join(', ') || '—'}.`);
      }
      if (!changes.length && JSON.stringify(oldFindings) !== JSON.stringify(newFindings)) {
        changes.push(fill('findingsChange', {
          old: oldFindings.map(statusLabel).join(', '), new: newFindings.map(statusLabel).join(', '),
        }));
      }
      if (item.oldMobilityGrade !== item.newMobilityGrade) {
        changes.push(fill('mobilityChange', {
          old: item.oldMobilityGrade ? ['I', 'II', 'III'][item.oldMobilityGrade - 1] : '—',
          new: item.newMobilityGrade ? ['I', 'II', 'III'][item.newMobilityGrade - 1] : '—',
        }));
      }
      if (!changes.length && /notes updated/i.test(item.description ?? '')) changes.push(t('notesUpdated'));
      return changes.join(' ') || t('recordUpdated');
    };
    const historyDescriptionHtml = (item: PatientToothHistoryResponse): string => {
      const formatted = (key: string, values: Record<string, string>) => Object.entries(values).reduce(
        (message, [name, value]) => message.replaceAll(`{${name}}`, `<strong>${safe(value)}</strong>`),
        safe(t(key)),
      );
      const changes: string[] = [];
      const oldFindings = historyFindings(item, 'old');
      const newFindings = historyFindings(item, 'new');
      if (JSON.stringify(item.oldConditions) !== JSON.stringify(item.newConditions)) {
        changes.push(`Diagnostic/stare clinică: <strong>${safe(item.oldConditions.map(statusLabel).join(', '))}</strong> → <strong>${safe(item.newConditions.map(statusLabel).join(', '))}</strong>.`);
      }
      if (JSON.stringify(item.oldRestorations) !== JSON.stringify(item.newRestorations)) {
        changes.push(`Restaurări existente: <strong>${safe(item.oldRestorations.map(statusLabel).join(', ') || '—')}</strong> → <strong>${safe(item.newRestorations.map(statusLabel).join(', ') || '—')}</strong>.`);
      }
      if (!changes.length && JSON.stringify(oldFindings) !== JSON.stringify(newFindings)) {
        changes.push(formatted('findingsChange', {
          old: oldFindings.map(statusLabel).join(', '),
          new: newFindings.map(statusLabel).join(', '),
        }));
      }
      if (item.oldMobilityGrade !== item.newMobilityGrade) {
        changes.push(formatted('mobilityChange', {
          old: item.oldMobilityGrade ? ['I', 'II', 'III'][item.oldMobilityGrade - 1] : '—',
          new: item.newMobilityGrade ? ['I', 'II', 'III'][item.newMobilityGrade - 1] : '—',
        }));
      }
      return changes.length ? changes.join('<br>') : safe(historyDescription(item));
    };
    const section = (title: string, content: string) => `<section><h2>${safe(title)}</h2>${content}</section>`;
    const empty = (message: string) => `<p class="muted">${safe(message)}</p>`;
    const diagnosesByVisit = new Map<string, VisitDiagnosis[]>();
    for (const diagnosis of diagnoses) {
      if (!diagnosis.visitId) continue;
      diagnosesByVisit.set(diagnosis.visitId, [...(diagnosesByVisit.get(diagnosis.visitId) ?? []), diagnosis]);
    }
    const proceduresByVisit = new Map<string, VisitProcedure[]>();
    for (const procedure of procedures) {
      proceduresByVisit.set(procedure.visitId, [...(proceduresByVisit.get(procedure.visitId) ?? []), procedure]);
    }
    const visitHtml = visitList.length ? visitList.map((item) => `
      <article class="record">
        <div class="record-heading"><strong>${safe(date(item.visitDate))}</strong><span>${safe(statusLabel(item.status))}</span></div>
        <p>${safe(t('doctor'))}: ${safe(`${item.doctorName} ${item.doctorSurname}`)} · ${item.durationMinutes} ${safe(t('minutes'))}</p>
        ${item.description ? `<p><b>${safe(t('treatment'))}:</b> ${safe(item.description)}</p>` : ''}
        ${item.notes ? `<p><b>${safe(t('notes'))}:</b> ${safe(item.notes)}</p>` : ''}
        ${(diagnosesByVisit.get(item.visitId) ?? []).map((diagnosis) => `<p><b>Diagnostic${diagnosis.toothNumber ? ` · dintele ${diagnosis.toothNumber}` : ''}:</b> ${safe(diagnosis.diagnosisName)}${diagnosis.diagnosisCode ? ` · ${safe(diagnosis.diagnosisCode)} ${safe(diagnosis.codeSystem || '')}` : ''}${diagnosis.classification ? ` · ${safe(diagnosis.classificationSystem || 'Clasificare')}: ${safe(diagnosis.classification)}` : ''}${diagnosis.affectedArea ? ` · ${safe(diagnosis.affectedArea)}` : ''}${diagnosis.toothCondition ? `<br>Starea odontogramei: ${safe(statusLabel(diagnosis.toothCondition))}` : ''}<br><small>Diagnosticat de ${safe(diagnosis.diagnosedByName)} · înregistrat de ${safe(diagnosis.recordedByName)} · ${safe(date(diagnosis.diagnosedAt))}${diagnosis.clinicalStatus === 'RESOLVED' ? ` · rezolvat de ${safe(diagnosis.resolvedByName || '—')} la ${safe(date(diagnosis.resolvedAt || ''))}` : ' · activ'}</small>${diagnosis.notes ? `<br>${safe(diagnosis.notes)}` : ''}</p>`).join('')}
        ${(proceduresByVisit.get(item.visitId) ?? []).map((procedure) => `<p><b>Procedură${procedure.toothNumber ? ` · dintele ${procedure.toothNumber}` : ''}:</b> ${safe(procedure.procedureName)}${procedure.affectedArea ? ` · ${safe(procedure.affectedArea)}` : ''}${procedure.materials ? ` · materiale: ${safe(procedure.materials)}` : ''}${procedure.resultingRestoration ? `<br>Restaurarea curentă: ${safe(statusLabel(procedure.resultingRestoration))}` : ''}<br><small>Efectuată de ${safe(procedure.performedByName)} · înregistrată de ${safe(procedure.recordedByName)} · ${safe(date(procedure.performedAt))}</small>${procedure.outcome || procedure.notes ? `<br>${safe(procedure.outcome || procedure.notes)}` : ''}</p>`).join('')}
      </article>`).join('') : empty(t('noVisits'));
    const diseaseEvolutionText = visitList.slice(0, 2)
      .map((visit) => visit.notes || visit.description)
      .filter(Boolean)
      .join('; ');
    const toothHtml = teeth.length ? `<p class="legend">${safe(t('legend'))}</p><div class="tooth-grid">${[...teeth].sort((a, b) => a.toothNumber - b.toothNumber).map((item) => {
      const findings = findingsForTooth(item);
      const indicator = toothIndicator(findings);
      const state = item.conditions?.length ? item.conditions : findings.filter((finding) => !['FILLING', 'CROWN', 'IMPLANT'].includes(finding));
      const restorations = item.restorations?.length ? item.restorations : findings.filter((finding) => ['FILLING', 'CROWN', 'IMPLANT'].includes(finding));
      return `<div class="tooth"><strong>${indicator.mark ? `<span class="indicator ${indicator.kind}" aria-label="${safe(indicator.label)}">${indicator.mark}</span> ` : ''}${safe(t('tooth'))} ${item.toothNumber}</strong><span>Diagnostic / stare: ${safe(state.map(statusLabel).join(', ') || '—')}</span><span>Restaurări existente: ${safe(restorations.map(statusLabel).join(', ') || '—')}</span><small>${safe(statusLabel(item.toothType))}${item.mobilityGrade ? ` · ${['I', 'II', 'III'][item.mobilityGrade - 1]}` : ''}</small>${item.notes ? `<small>${safe(item.notes)}</small>` : ''}</div>`;
    }).join('')}</div>` : empty('—');
    const historyHtml = historyList.length ? historyList.map((item) => `
      <article class="record">
        <div class="record-heading"><strong>${safe(t('tooth'))} ${item.toothNumber} · ${safe(statusLabel(item.toothType))}</strong><span>${safe(item.changedAt ? date(item.changedAt) : '')}</span></div>
        <p>${historyDescriptionHtml(item)}</p>
        ${item.notes ? `<p><b>${safe(t('notes'))}:</b> ${safe(item.notes)}</p>` : ''}
      </article>`).join('') : empty(t('noHistory'));

    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${safe(t('title'))} - ${safe(patient.name)} ${safe(patient.surname)}</title>
      <style>
        @page { size: A4; margin: 0; }
        * { box-sizing: border-box; }
        body { margin: 12mm 14mm; color: #111; font: 9pt/1.25 "Times New Roman", serif; }
        .top { display:flex; justify-content:space-between; font-size:8pt; margin-bottom:10px; }
        .top strong { font-size:10pt; }
        h1 { margin: 10px 0 12px; text-align:center; font-size:15pt; font-weight:normal; }
        .formline { min-height:20px; border-bottom:1px solid #333; padding:2px 0; }
        .row { display:flex; gap:12px; align-items:end; margin:3px 0; }
        .date-row { display:flex; justify-content:center; align-items:end; gap:9px; margin:3px 0; }
        .date-field { display:flex; height:20px; align-items:end; justify-content:center; border-bottom:1px solid #333; }
        .date-field.day { width:38px; }
        .date-field.month { width:100px; }
        .field { flex:1; border-bottom:1px solid #333; min-height:20px; padding:2px 4px; }
        .label { white-space:nowrap; }
        .section { margin-top:5px; }
        .section-title { display:inline-block; white-space:nowrap; }
        .section-heading { display:flex; align-items:end; gap:3px; width:100%; }
        .section-heading .field { display:block; min-width:0; }
        .occlusion-row { display:grid; grid-template-columns:max-content minmax(0, 1fr) max-content minmax(0, 1fr); align-items:end; column-gap:6px; }
        .occlusion-row .field { display:block; min-width:0; }
        .ruled { height:19px; border-bottom:1px solid #555; }
        .tooth-area { display:block; margin:7px 0; }
        .legend { margin-bottom:5px; font-size:8pt; }
        .tooth-chart { display:flex; flex-direction:column; gap:5px; width:100%; }
        .tooth-arch { display:grid; max-width:100%; margin:0 auto; }
        .tooth-cell { display:flex; flex-direction:column; min-width:0; height:44px; border:1px solid #555; text-align:center; }
        .tooth-cell + .tooth-cell { border-left:0; }
        .tooth-number { display:flex; min-height:21px; align-items:center; justify-content:center; border-bottom:1px solid #777; font-size:8pt; }
        .tooth-mark { display:flex; flex:1; align-items:center; justify-content:center; min-width:0; padding:0 1px; font-size:6.5pt; white-space:nowrap; }
        .signature { display:flex; gap:40px; margin-top:24px; }
        .signature div { display:flex; flex:1; align-items:end; gap:6px; padding-bottom:4px; }
        .signature-line { flex:1; min-width:24px; height:1em; border-bottom:1px solid #333; }
        .muted { color:#555; }
        @media print { body { print-color-adjust:exact; -webkit-print-color-adjust:exact; } }
      </style></head><body>
      <div class="top"><div><strong>${safe(organization.name)}</strong><div>IDNO: ${safe(organization.idno)}</div></div><div style="text-align:right">Documentație medicală<br>Formular Nr. 043/e<br>Aprobat de MS al RM nr. 828 din 31.10.2011</div></div>
      <h1>FIȘA MEDICALĂ A BOLNAVULUI STOMATOLOGIC Nr. ${safe(patient.patientNumber)}</h1>
      <div class="date-row"><div class="date-field day">${String(today.getDate()).padStart(2, '0')}</div><div class="date-field month">${new Intl.DateTimeFormat('ro-RO', { month: 'long' }).format(today)}</div><span>${today.getFullYear()}</span></div>
      <div class="row"><span class="label">Nume, prenume</span><div class="field">${safe(`${patient.name} ${patient.surname}`)}</div><span class="label">a/n</span><div class="field" style="max-width:100px">${safe(day(patient.dateOfBirth))}</div></div>
      <div class="row"><span class="label">Sex</span><div class="field">${safe(patient.gender === 'MALE' ? 'Masculin' : patient.gender === 'FEMALE' ? 'Feminin' : '')}</div><span class="label">Profesia</span><div class="field">${safe(patient.profession?.trim() ?? '')}</div><span class="label">Tel:</span><div class="field">${safe(patient.phone)}</div></div>
      <div class="row"><span class="label">Adresa la domiciliu</span><div class="field">${safe(patient.homeAddress ?? '')}</div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Diagnosticul</span><span class="field">${safe(patient.diagnosis?.trim() || visitList[0]?.description || '')}</span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Acuze</span><span class="field">${safe(patient.complaints?.trim() || visitList[0]?.notes || '')}</span></div><div class="ruled"></div></div>
      <div class="row"><span>Boli / afecțiuni</span><div class="field">${safe(patient.diseases?.trim() ?? '')}</div><span>Alergii</span><div class="field">${safe(patient.allergies?.trim() ?? '')}</div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Boli antecedente și concomitente</span><span class="field">${safe(patient.medicalHistory?.trim() ?? '')}</span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Evoluția actualei maladie</span><span class="field">${safe(patient.currentIllness?.trim() || diseaseEvolutionText)}</span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Examen extraoral</span><span class="field">${safe(patient.objectiveExam?.trim() ?? '')}</span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Examen intraoral</span><span class="field">${safe(patient.oralCavityExam?.trim() ?? '')}</span></div><div class="ruled"></div></div>
      ${uniqueTeeth.length ? `<div class="tooth-area"><div class="legend">Semne convenționale: lipsă – L, carie – C, pulpită – P, periodontită – Pt, rădăcină – R, plombat – Pl, coroană – Cr, implant – I, sănătos – ✓</div><div class="tooth-chart">${toothArchHtml(upperTeeth)}${toothArchHtml(lowerTeeth)}</div></div>` : `<p class="legend">${safe(t('noTeeth'))}</p>`}
      <div class="section occlusion-row"><span>Raport de ocluzie</span><span class="field"></span><span>Tip de ocluzie</span><span class="field"></span></div>
      <div class="section"><div class="section-heading"><span class="section-title">Starea mucoasei bucale</span><span class="field"></span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Investigații paraclinice</span><span class="field"></span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Plan de tratament</span><span class="field"></span></div><div class="ruled"></div><div class="ruled"></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Epicriza</span><span class="field"></span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Recomandări practice</span><span class="field"></span></div><div class="ruled"></div></div>
      <div class="section"><div class="section-heading"><span class="section-title">Grupa de dispensarizare</span><span class="field"></span></div><div class="ruled"></div></div>
      <div class="signature"><div><span>Medic curant</span><span class="signature-line"></span></div><div><span>Șef secție</span><span class="signature-line"></span></div></div>
      <script>window.addEventListener('load', function(){ setTimeout(function(){ window.focus(); window.print(); }, 250); });</script>
      </body></html>`);
    printWindow.document.close();
  }
}
