import {
  Component,
  ChangeDetectorRef,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideStethoscope, LucideX } from '@lucide/angular';
import { catchError, finalize, of } from 'rxjs';
import {
  CreatePatientToothRequest,
  PatientToothHistoryResponse,
  PatientToothResponse,
  ToothFinding,
  ToothCondition,
  ToothRestoration,
  ToothType,
} from '../../../../core/models/patient-tooth';
import { PatientToothService } from '../../../../core/services/patient-tooth-service';
import {
  CustomSelectInput,
  SelectOption,
} from '../../../../components/custom-inputs/custom-select-input/custom-select-input';
import { Container } from '../../../../components/container/container';
import { HttpErrorService } from '../../../../core/services/http-error-service';
import { VisitDiagnosis, VisitResponse, TreatmentPlanItem, VisitToothAssessment } from '../../../../core/models/visit';
import { LocalizedDatePipe } from '../../../../core/pipes/localized-date-pipe';
import { ToothHistoryPanel } from './tooth-history-panel';
import { historyEventDescription, historyEventDescriptionHtml } from './tooth-history-presentation';
import {
  isMidline as toothIsMidline,
  sameToothPosition,
  teethInArch,
  Tooth,
  ToothRecord,
  toothOptions,
  toToothRecord,
} from './tooth-chart.utils';

@Component({
  selector: 'app-overview',
  imports: [
    Container,
    CustomSelectInput,
    ToothHistoryPanel,
    LocalizedDatePipe,
    LucideStethoscope,
    LucideX,
  ],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview {
  readonly patientId = input.required<string>();
  readonly initialTeeth = input.required<PatientToothResponse[]>();
  readonly initialToothHistory = input.required<PatientToothHistoryResponse[]>();
  readonly initialToothError = input('');
  readonly initialToothHistoryError = input('');
  readonly visits = input<VisitResponse[]>([]);
  readonly activeDiagnoses = input<VisitDiagnosis[]>([]);
  readonly treatmentPlan = input<TreatmentPlanItem[]>([]);
  readonly toothAssessments = input<VisitToothAssessment[]>([]);
  readonly openVisitRecord = output<{ visitId: string; toothNumber?: number }>();
  readonly createVisit = output<void>();
  readonly createVisitForTooth = output<number>();
  readonly openVisitForTooth = output<{ visitId: string; toothNumber: number }>();

  private readonly patientToothService = inject(PatientToothService);
  private readonly httpErrorService = inject(HttpErrorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private previousPatientId = '';

  readonly toothHistory = signal<PatientToothHistoryResponse[]>([]);
  readonly toothHistoryFilter = signal<number | null>(null);
  readonly toothHistoryError = signal('');
  readonly toothError = signal('');

  constructor() {
    effect(() => {
      const patientId = this.patientId();
      const samePatient = patientId === this.previousPatientId;
      const previousSelection = untracked(() => this.selectedToothNumber());
      this.previousPatientId = patientId;
      const teeth = this.initialTeeth();
      this.toothHistory.set(this.initialToothHistory());
      this.toothHistoryFilter.set(samePatient && previousSelection ? previousSelection : null);
      this.toothError.set(this.initialToothError());
      this.toothHistoryError.set(this.initialToothHistoryError());
      this.selectedVisitId.set('');
      this.toothRecords.set(
        Object.fromEntries(teeth.map((tooth) => [tooth.toothNumber, toToothRecord(tooth)])),
      );
      const firstTooth = untracked(
        () =>
          teethInArch(Object.values(this.toothRecords()), 'upper')[0] ??
          teethInArch(Object.values(this.toothRecords()), 'lower')[0] ??
          null,
      );
      const selectedTooth = samePatient
        ? this.toothRecords()[previousSelection] ?? firstTooth
        : firstTooth;
      this.selectedToothNumber.set(selectedTooth?.number ?? 0);
    });
  }

  readonly selectedToothNumber = signal(0);
  readonly toothRecords = signal<Record<number, ToothRecord>>({});
  readonly isLoadingToothHistory = signal(false);
  readonly newToothType = signal<ToothType>('PERMANENT');
  readonly newToothNumber = signal<number | null>(null);
  readonly isAddingTooth = signal(false);
  readonly addToothError = signal('');
  readonly addToothMessage = signal('');
  readonly toothTypeSelectOptions = computed<SelectOption[]>(() => {
    return [
      { value: 'PERMANENT', label: 'Permanent' },
      { value: 'PRIMARY', label: 'Temporar' },
    ];
  });
  readonly upperTeeth = computed(() => teethInArch(Object.values(this.toothRecords()), 'upper'));
  readonly lowerTeeth = computed(() => teethInArch(Object.values(this.toothRecords()), 'lower'));
  readonly availableToothOptions = computed(() =>
    toothOptions(Object.values(this.toothRecords()), this.newToothType()),
  );
  readonly availableToothSelectOptions = computed<SelectOption[]>(() =>
    this.availableToothOptions().map((option) => {
        return {
        value: String(option.number),
        label: `${'Dinte'} ${option.number}${
          option.replacesToothNumber
            ? ` (${'înlocuiește'} ${option.replacesToothNumber})`
            : ''
        }`,
      };
    }),
  );
  readonly selectedTooth = computed(() => this.toothRecords()[this.selectedToothNumber()] ?? null);
  readonly selectedToothDiagnoses = computed(() => this.activeDiagnoses().filter(
    (diagnosis) => diagnosis.toothNumber === this.selectedToothNumber(),
  ));
  readonly selectedToothPlan = computed(() => this.openPlanItems().filter(
    (item) => item.toothNumber === this.selectedToothNumber(),
  ));
  readonly openPlanItems = computed(() => this.treatmentPlan().filter(
    (item) => !['COMPLETED', 'DECLINED', 'CANCELLED'].includes(item.status),
  ));
  readonly recentVisits = computed(() => [...this.visits()]
    .sort((a, b) => Date.parse(b.visitDate) - Date.parse(a.visitDate))
    .slice(0, 3));
  readonly visitSelectOptions = computed<SelectOption[]>(() => [...this.visits()]
    .sort((a, b) => Date.parse(b.visitDate) - Date.parse(a.visitDate))
    .map((visit) => ({
      value: visit.visitId,
      label: `${new Date(visit.visitDate).toLocaleDateString('ro-RO')} · ${visit.doctorName} ${visit.doctorSurname} · ${visit.status === 'IN_PROGRESS' ? 'În desfășurare' : 'Finalizată'}`,
    })));
  readonly selectedVisitId = signal('');
  selectTooth(tooth: Tooth): void {
    this.selectedToothNumber.set(tooth.number);
    this.toothHistoryFilter.set(tooth.number);
  }

  openDiagnosisRecord(diagnosis: VisitDiagnosis): void {
    if (!diagnosis.visitId) return;
    this.openVisitRecord.emit({ visitId: diagnosis.visitId, toothNumber: diagnosis.toothNumber ?? undefined });
  }

  toothHistorySummary(event: PatientToothHistoryResponse): string {
    return historyEventDescription(event);
  }

  toothHistorySummaryHtml(event: PatientToothHistoryResponse): string {
    return historyEventDescriptionHtml(event);
  }

  openPlanRecord(item: TreatmentPlanItem): void {
    this.openVisitRecord.emit({ visitId: item.sourceVisitId, toothNumber: item.toothNumber ?? undefined });
  }

  createVisitForSelectedTooth(): void {
    const toothNumber = this.selectedToothNumber();
    if (toothNumber) this.createVisitForTooth.emit(toothNumber);
  }

  openSelectedToothInVisit(): void {
    const visitId = this.selectedVisitId();
    const toothNumber = this.selectedToothNumber();
    if (visitId && toothNumber) this.openVisitForTooth.emit({ visitId, toothNumber });
  }

  toothSummaryLabels(tooth: Tooth): string[] {
    const record = this.toothRecords()[tooth.number];
    if (!record) return [];
    const labels = record.conditions
      .filter((condition) => condition !== 'NOT_ASSESSED')
      .map((condition) => this.conditionLabel(condition));
    labels.push(...record.restorations.map((restoration) => this.restorationLabel(restoration)));
    if (record.mobilityGrade) labels.push(`Mobilitate · gradul ${record.mobilityGrade}`);
    return labels;
  }

  latestToothEvent(toothNumber: number): PatientToothHistoryResponse | null {
    return this.toothHistory()
      .filter((event) => event.toothNumber === toothNumber)
      .sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt))[0] ?? null;
  }

  latestToothAssessment(toothNumber: number): VisitToothAssessment | null {
    return this.toothAssessments()
      .filter((assessment) => assessment.toothNumber === toothNumber)
      .sort((a, b) => Date.parse(b.assessedAt) - Date.parse(a.assessedAt))[0] ?? null;
  }

  showAllToothHistory(): void {
    this.toothHistoryFilter.set(null);
  }

  changeNewToothType(value: string): void {
    if (value !== 'PRIMARY' && value !== 'PERMANENT') return;

    this.newToothType.set(value);
    this.newToothNumber.set(null);
    this.addToothError.set('');
  }

  changeNewToothNumber(value: string): void {
    this.newToothNumber.set(value ? Number(value) : null);
    this.addToothError.set('');
  }

  addTooth(): void {
    const patientId = this.patientId();
    const option = this.availableToothOptions().find(
      (tooth) => tooth.number === this.newToothNumber(),
    );
    if (!patientId || !option || this.isAddingTooth()) return;

    const request: CreatePatientToothRequest = {
      toothNumber: option.number,
      toothType: option.type,
      conditions: ['NOT_ASSESSED'],
      restorations: [],
    };

    this.isAddingTooth.set(true);
    this.addToothError.set('');
    this.addToothMessage.set('');
    this.patientToothService
      .addPatientTooth(patientId, request)
      .pipe(finalize(() => this.isAddingTooth.set(false)))
      .subscribe({
        next: (addedTooth) => {
          this.toothRecords.update((records) => {
            const updatedRecords = Object.fromEntries(
              Object.entries(records).filter(
                ([, tooth]) => !sameToothPosition(tooth.number, addedTooth.toothNumber),
              ),
            );
            return {
              ...updatedRecords,
              [addedTooth.toothNumber]: toToothRecord(addedTooth),
            };
          });
          this.selectedToothNumber.set(addedTooth.toothNumber);
          this.toothHistoryFilter.set(addedTooth.toothNumber);
          this.newToothNumber.set(null);
          this.refreshToothHistory(patientId);
          this.addToothMessage.set(
            option.replacesToothNumber
              ? `Dintele ${option.replacesToothNumber} a fost înlocuit cu dintele ${addedTooth.toothNumber}.`
              : `Dintele ${addedTooth.toothNumber} a fost adăugat.`,
          );
        },
        error: (error) => {
          console.error('Failed to add patient tooth:', error);
          this.addToothError.set(
            this.httpErrorService.message(error, 'Dintele nu a putut fi adăugat. Încearcă din nou.'),
          );
        },
      });
  }

  findingLabel(finding: ToothFinding): string {
    const labels: Record<ToothFinding, string> = {
      NOT_ASSESSED: 'Neevaluat', HEALTHY: 'Sănătos', CARIES: 'Carie', PULPITIS: 'Pulpită',
      PERIODONTITIS: 'Periodontită', PERIODONTAL_DISEASE: 'Boală parodontală', ROOT_PROBLEM: 'Afectare radiculară (termen vechi)', TRAUMA: 'Traumă',
      FILLING: 'Plombă', CROWN: 'Coroană', IMPLANT: 'Implant', MISSING: 'Lipsește',
    };
    return labels[finding];
  }

  conditionLabel(condition: ToothCondition): string {
    return this.findingLabel(condition);
  }

  restorationLabel(restoration: ToothRestoration): string {
    return this.findingLabel(restoration);
  }

  toothCaptionLabel(tooth: Tooth): string {
    const findings = this.findingsFor(tooth);
    if (findings.includes('MISSING')) return 'Lipsește';
    const problem = findings.find((finding) => [
      'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA',
    ].includes(finding));
    if (problem) return this.findingLabel(problem);
    if (findings.includes('IMPLANT')) return 'Implant';
    if (findings.includes('NOT_ASSESSED')) return 'Neevaluat';
    if (findings.includes('HEALTHY')) return 'Sănătos';
    if (findings.some((finding) => ['CROWN', 'FILLING'].includes(finding))) return 'Restaurat';
    return this.findingLabel(findings[0]);
  }

  toothCaptionColor(tooth: Tooth): string {
    if (this.hasAbsentTooth(tooth)) return 'var(--color-secondary)';
    if (this.hasFinding(tooth, 'CARIES')) return 'var(--odontogram-caries)';
    if (this.hasFinding(tooth, 'PULPITIS')) return 'var(--odontogram-pulpitis)';
    if (this.hasFinding(tooth, 'PERIODONTITIS', 'ROOT_PROBLEM')) return 'var(--odontogram-apical)';
    if (this.hasFinding(tooth, 'PERIODONTAL_DISEASE')) return 'var(--odontogram-periodontal)';
    if (this.hasFinding(tooth, 'TRAUMA')) return 'var(--odontogram-trauma)';
    if (this.hasFinding(tooth, 'IMPLANT')) return 'var(--odontogram-implant)';
    if (this.isNotAssessed(tooth)) return 'var(--odontogram-unassessed-border)';
    if (this.hasFinding(tooth, 'HEALTHY')) return 'var(--odontogram-healthy)';
    if (this.hasFinding(tooth, 'CROWN', 'FILLING')) return 'var(--odontogram-restoration)';
    return 'var(--color-secondary)';
  }

  findingSummary(tooth: Tooth): string {
    const findings = this.findingsFor(tooth);
    const labels = findings.map((finding) => this.findingLabel(finding));
    const mobility = this.mobilityLabel(tooth);
    if (mobility) labels.push(mobility);
    return labels.join(', ');
  }

  hasFinding(tooth: Tooth, ...findings: ToothFinding[]): boolean {
    const current = this.findingsFor(tooth);
    return findings.some((finding) => current.includes(finding));
  }

  mobilityLabel(tooth: Tooth): string {
    const grade = this.mobilityGradeFor(tooth);
    return grade ? `Mobilitate — gradul ${['', 'I', 'II', 'III'][grade]}` : '';
  }

  mobilityBadge(tooth: Tooth): string {
    const grade = this.mobilityGradeFor(tooth);
    return grade ? ['', 'I', 'II', 'III'][grade] : '';
  }

  isNotAssessed(tooth: Tooth): boolean {
    return this.conditionsFor(tooth).includes('NOT_ASSESSED');
  }

  private findingsFor(tooth: Tooth): ToothFinding[] {
    const record = this.toothRecords()[tooth.number];
    return record ? [...this.conditionsFor(tooth), ...this.restorationsFor(tooth)] : ['NOT_ASSESSED'];
  }

  private conditionsFor(tooth: Tooth): ToothCondition[] {
    const stored = this.toothRecords()[tooth.number]?.conditions ?? ['NOT_ASSESSED'];
    const activeDiagnoses = this.activeDiagnoses()
      .filter((diagnosis) => diagnosis.clinicalStatus === 'ACTIVE' && diagnosis.toothNumber === tooth.number)
      .map((diagnosis) => diagnosis.toothCondition)
      .filter((condition): condition is ToothCondition => condition !== null && condition !== undefined);
    if (!activeDiagnoses.length) return stored;
    const existing = stored.filter((condition) => !['NOT_ASSESSED', 'HEALTHY', 'MISSING'].includes(condition));
    return [...new Set([...existing, ...activeDiagnoses])];
  }

  private restorationsFor(tooth: Tooth): ToothRestoration[] {
    return this.toothRecords()[tooth.number]?.restorations ?? [];
  }

  private mobilityGradeFor(tooth: Tooth): number | null {
    return this.toothRecords()[tooth.number]?.mobilityGrade ?? null;
  }

  isProblem(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA');
  }

  hasAbsentTooth(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'MISSING');
  }

  toothCrownFill(tooth: Tooth): string {
    if (this.hasFinding(tooth, 'CARIES')) return '#fecaca';
    if (this.hasFinding(tooth, 'TRAUMA')) return '#ddd6fe';
    if (this.hasFinding(tooth, 'CROWN')) return '#e0f2fe';
    if (this.isNotAssessed(tooth)) return 'var(--odontogram-unassessed)';
    return 'var(--odontogram-healthy)';
  }

  toothRootFill(tooth: Tooth): string {
    if (this.hasFinding(tooth, 'ROOT_PROBLEM', 'PERIODONTITIS')) return '#fed7aa';
    if (this.hasFinding(tooth, 'PULPITIS')) return '#c4b5fd';
    if (this.hasFinding(tooth, 'PERIODONTAL_DISEASE')) return '#fde68a';
    if (this.isNotAssessed(tooth)) return 'var(--odontogram-unassessed)';
    return 'var(--odontogram-healthy)';
  }

  hasRootProblem(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'ROOT_PROBLEM');
  }

  hasGumDisease(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'PERIODONTAL_DISEASE');
  }

  hasCaries(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'CARIES');
  }

  hasPulpitis(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'PULPITIS');
  }

  hasPeriodontitis(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'PERIODONTITIS');
  }

  hasFilling(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'FILLING');
  }

  private refreshToothHistory(patientId: string): void {
    this.isLoadingToothHistory.set(true);
    this.toothHistoryError.set('');
    this.patientToothService
      .getPatientToothHistory(patientId)
      .pipe(
        catchError((error) => {
          console.error('Failed to refresh patient tooth history:', error);
          this.toothHistoryError.set(
            this.httpErrorService.message(error, 'Istoricul dinților nu s-a putut actualiza.'),
          );
          return of(null);
        }),
        finalize(() => this.isLoadingToothHistory.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((history) => {
        if (history) {
          this.toothHistory.set(history);
        }
      });
  }

  isMidline(tooth: Tooth, previousTooth?: Tooth): boolean {
    return toothIsMidline(tooth, previousTooth);
  }
}
