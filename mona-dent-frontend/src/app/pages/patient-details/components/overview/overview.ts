import {
  Component,
  ChangeDetectorRef,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideChevronsLeft,
  LucideChevronsRight,
  LucideStethoscope,
  LucideX,
} from '@lucide/angular';
import { catchError, finalize, of } from 'rxjs';
import {
  CreatePatientToothRequest,
  PatientToothHistoryResponse,
  PatientToothResponse,
  MobilityGrade,
  ToothFinding,
  ToothType,
  UpdatePatientToothRequest,
} from '../../../../core/models/PatientTooth';
import { PatientToothService } from '../../../../core/services/patient-tooth-service';
import {
  CustomSelectInput,
  SelectOption,
} from '../../../../components/custom-inputs/custom-select-input/custom-select-input';
import { Container } from '../../../../components/container/container';
import { LocalizedDatePipe } from '../../../../core/pipes/localized-date-pipe';
import { HttpErrorService } from '../../../../core/services/http-error-service';
import {
  isMidline as toothIsMidline,
  sameToothPosition,
  teethInArch,
  Tooth,
  ToothRecord,
  toothOptions,
  toToothRecord,
} from './tooth-chart.utils';
import {
  historyEventDescription,
  historyEventDescriptionHtml,
  historyEventLabel,
  historyToothTypeLabel,
  historyValueLabel,
  mobilityHistoryLabel,
} from './tooth-history-presentation';

@Component({
  selector: 'app-overview',
  imports: [
    Container,
    CustomSelectInput,
    LocalizedDatePipe,
    LucideCheck,
    LucideChevronLeft,
    LucideChevronRight,
    LucideChevronsLeft,
    LucideChevronsRight,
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

  private readonly patientToothService = inject(PatientToothService);
  private readonly httpErrorService = inject(HttpErrorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly toothHistory = signal<PatientToothHistoryResponse[]>([]);
  readonly toothHistoryPage = signal(0);
  readonly toothHistoryPageSize = 10;
  readonly toothHistoryFilter = signal<number | null>(null);
  readonly filteredToothHistory = computed(() => {
    const selected = this.toothHistoryFilter();
    return [...this.toothHistory()]
      .filter((event) => selected === null || event.toothNumber === selected || event.previousToothNumber === selected)
      .sort((a, b) => (b.changedAt ?? '').localeCompare(a.changedAt ?? ''));
  });
  readonly toothHistoryPageCount = computed(() =>
    Math.max(1, Math.ceil(this.filteredToothHistory().length / this.toothHistoryPageSize)),
  );
  readonly visibleToothHistory = computed(() => {
    const start = this.toothHistoryPage() * this.toothHistoryPageSize;
    return this.filteredToothHistory().slice(start, start + this.toothHistoryPageSize);
  });
  readonly toothHistoryError = signal('');
  readonly toothError = signal('');

  constructor() {
    effect(() => {
      this.patientId();
      const teeth = this.initialTeeth();
      this.toothHistory.set(this.initialToothHistory());
      this.toothHistoryPage.set(0);
      this.toothHistoryFilter.set(null);
      this.toothError.set(this.initialToothError());
      this.toothHistoryError.set(this.initialToothHistoryError());
      this.toothRecords.set(
        Object.fromEntries(teeth.map((tooth) => [tooth.toothNumber, toToothRecord(tooth)])),
      );
      const firstTooth = untracked(
        () =>
          teethInArch(Object.values(this.toothRecords()), 'upper')[0] ??
          teethInArch(Object.values(this.toothRecords()), 'lower')[0] ??
          null,
      );
      this.selectedToothNumber.set(firstTooth?.number ?? 0);
      this.toothNotesDraft.set(
        firstTooth?.number
          ? (teeth.find((tooth) => tooth.toothNumber === firstTooth.number)?.notes ?? '')
          : '',
      );
      this.toothFindingsDraft.set(null);
      this.toothMobilityDraft.set(null);
      this.toothSaveMessage.set('');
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
  readonly findingGroups: { title: string; findings: ToothFinding[] }[] = [
    { title: 'Afecțiuni', findings: ['CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM'] },
    { title: 'Tratamente și restaurări', findings: ['FILLING', 'CROWN', 'IMPLANT'] },
  ];
  readonly findingOrder: ToothFinding[] = [
    'NOT_ASSESSED', 'HEALTHY', 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE',
    'ROOT_PROBLEM', 'FILLING', 'CROWN', 'IMPLANT', 'MISSING',
  ];
  readonly assessmentStatusOptions = computed<SelectOption[]>(() => {
    return [
      { value: 'NOT_ASSESSED', label: 'Neevaluat' },
      { value: 'HEALTHY', label: 'Sănătos' },
      { value: 'MISSING', label: 'Lipsește' },
    ];
  });
  readonly mobilityOptions = computed<SelectOption[]>(() => {
    return [
      { value: '', label: 'Fără mobilitate' },
      { value: '1', label: 'Mobilitate — gradul I' },
      { value: '2', label: 'Mobilitate — gradul II' },
      { value: '3', label: 'Mobilitate — gradul III' },
    ];
  });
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
  readonly selectedToothRecord = computed(
    () => this.toothRecords()[this.selectedToothNumber()] ?? null,
  );
  readonly toothNotesDraft = signal('');
  readonly toothFindingsDraft = signal<ToothFinding[] | null>(null);
  readonly toothMobilityDraft = signal<MobilityGrade | 0 | null>(null);
  readonly isSavingTooth = signal(false);
  readonly toothSaveMessage = signal('');
  selectTooth(tooth: Tooth): void {
    this.selectedToothNumber.set(tooth.number);
    this.toothHistoryFilter.set(tooth.number);
    this.toothHistoryPage.set(0);
    this.toothNotesDraft.set(this.toothRecords()[tooth.number]?.notes ?? '');
    this.toothFindingsDraft.set(null);
    this.toothMobilityDraft.set(null);
    this.toothSaveMessage.set('');
  }

  showAllToothHistory(): void {
    this.toothHistoryFilter.set(null);
    this.toothHistoryPage.set(0);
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
      findings: ['NOT_ASSESSED'],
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
          this.toothHistoryPage.set(0);
          this.toothNotesDraft.set(addedTooth.notes ?? '');
          this.toothFindingsDraft.set(null);
          this.toothMobilityDraft.set(null);
          this.newToothNumber.set(null);
          this.refreshToothHistory(patientId);
          this.addToothMessage.set(
            option.replacesToothNumber
              ? `Tooth ${option.replacesToothNumber} was replaced by tooth ${addedTooth.toothNumber}.`
              : `Tooth ${addedTooth.toothNumber} was added.`,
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

  toggleFinding(finding: ToothFinding, checked: boolean): void {
    const record = this.selectedToothRecord();
    if (!record) return;
    let findings = [...(this.toothFindingsDraft() ?? record.findings)];
    if (checked) {
      if (finding === 'IMPLANT') {
        findings = findings.filter((item) => item === 'HEALTHY');
      } else if (finding === 'CROWN') {
        findings = findings.filter((item) => item !== 'IMPLANT' && item !== 'NOT_ASSESSED' && item !== 'MISSING');
      } else if (['CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM'].includes(finding)) {
        findings = findings.filter((item) => !['HEALTHY', 'NOT_ASSESSED', 'MISSING', 'IMPLANT'].includes(item));
      } else if (finding === 'FILLING') {
        findings = findings.filter((item) => !['NOT_ASSESSED', 'MISSING', 'IMPLANT'].includes(item));
      }
      if (!findings.includes(finding)) findings.push(finding);
    } else {
      findings = findings.filter((item) => item !== finding);
      if (!findings.length) findings = ['NOT_ASSESSED'];
    }
    findings.sort((a, b) => this.findingOrder.indexOf(a) - this.findingOrder.indexOf(b));
    this.toothFindingsDraft.set(findings);
    this.toothSaveMessage.set('');
  }

  assessmentStatusValue(): string {
    const findings = this.selectedToothRecord()?.findings ?? [];
    const draft = this.toothFindingsDraft();
    const current = draft ?? findings;
    if (current.includes('MISSING')) return 'MISSING';
    if (current.includes('HEALTHY')) return 'HEALTHY';
    if (current.includes('NOT_ASSESSED')) return 'NOT_ASSESSED';
    return '';
  }

  changeAssessmentStatus(value: string): void {
    if (value !== 'NOT_ASSESSED' && value !== 'HEALTHY' && value !== 'MISSING') return;
    const record = this.selectedToothRecord();
    if (!record) return;
    let findings = [...(this.toothFindingsDraft() ?? record.findings)];
    if (value === 'NOT_ASSESSED' || value === 'MISSING') {
      findings = [value];
      this.toothMobilityDraft.set(0);
    } else {
      findings = findings.filter((item) => ![
        'NOT_ASSESSED', 'MISSING', 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM',
      ].includes(item));
      if (!findings.includes('HEALTHY')) findings.push('HEALTHY');
    }
    findings.sort((a, b) => this.findingOrder.indexOf(a) - this.findingOrder.indexOf(b));
    this.toothFindingsDraft.set(findings);
    this.toothSaveMessage.set('');
  }

  isFindingSelected(finding: ToothFinding): boolean {
    const record = this.selectedToothRecord();
    return (this.toothFindingsDraft() ?? record?.findings ?? []).includes(finding);
  }

  changeMobilityGrade(value: string): void {
    if (value !== '' && value !== '1' && value !== '2' && value !== '3') return;
    this.toothMobilityDraft.set(value ? Number(value) as MobilityGrade : 0);
    this.toothSaveMessage.set('');
  }

  selectedMobilityGradeValue(): string {
    const record = this.selectedToothRecord();
    const draft = this.toothMobilityDraft();
    const grade = draft === null ? record?.mobilityGrade ?? null : draft;
    return grade ? String(grade) : '';
  }

  findingLabel(finding: ToothFinding): string {
    const labels: Record<ToothFinding, string> = {
      NOT_ASSESSED: 'Neevaluat', HEALTHY: 'Sănătos', CARIES: 'Carie', PULPITIS: 'Pulpită',
      PERIODONTITIS: 'Periodontită', PERIODONTAL_DISEASE: 'Parodontoză', ROOT_PROBLEM: 'Problemă la rădăcină',
      FILLING: 'Plombă', CROWN: 'Coroană', IMPLANT: 'Implant', MISSING: 'Lipsește',
    };
    return labels[finding];
  }

  toothCaptionLabel(tooth: Tooth): string {
    const findings = this.findingsFor(tooth);
    if (findings.includes('MISSING')) return 'Lipsește';
    const problem = findings.find((finding) => [
      'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM',
    ].includes(finding));
    if (problem) return this.findingLabel(problem);
    if (findings.includes('IMPLANT')) return 'Implant';
    if (findings.includes('NOT_ASSESSED')) return 'Neevaluat';
    if (findings.includes('HEALTHY')) return 'Sănătos';
    if (findings.some((finding) => ['CROWN', 'FILLING'].includes(finding))) return 'Sănătos';
    return this.findingLabel(findings[0]);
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

  mobilityHistoryLabel(grade: MobilityGrade | null | undefined): string {
    return mobilityHistoryLabel(grade);
  }

  isNotAssessed(tooth: Tooth): boolean {
    const findings = this.findingsFor(tooth);
    return findings.includes('NOT_ASSESSED');
  }

  private findingsFor(tooth: Tooth): ToothFinding[] {
    const stored = this.toothRecords()[tooth.number]?.findings ?? ['NOT_ASSESSED'];
    return this.selectedToothNumber() === tooth.number ? this.toothFindingsDraft() ?? stored : stored;
  }

  private mobilityGradeFor(tooth: Tooth): MobilityGrade | null {
    const stored = this.toothRecords()[tooth.number]?.mobilityGrade ?? null;
    if (this.selectedToothNumber() !== tooth.number || this.toothMobilityDraft() === null) return stored;
    return this.toothMobilityDraft() || null;
  }

  isProblem(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM');
  }

  updateToothNotes(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) {
      this.toothNotesDraft.set(target.value);
      this.toothSaveMessage.set('');
    }
  }

  saveToothChanges(): void {
    const current = this.selectedToothRecord();
    if (!current) return;
    this.saveTooth({
      findings: this.toothFindingsDraft() ?? current.findings,
      mobilityGrade: this.toothMobilityDraft() === null
        ? current.mobilityGrade ?? null
        : this.toothMobilityDraft() || null,
      notes: this.toothNotesDraft(),
    });
  }

  toothNotesUnchanged(): boolean {
    return this.toothNotesDraft() === (this.selectedToothRecord()?.notes ?? '');
  }

  toothChangesUnchanged(): boolean {
    const current = this.selectedToothRecord();
    return (
      !!current &&
      this.toothNotesUnchanged() &&
      JSON.stringify(this.toothFindingsDraft() ?? current.findings) === JSON.stringify(current.findings) &&
      (this.toothMobilityDraft() === null ? current.mobilityGrade ?? null : this.toothMobilityDraft() || null) ===
        (current.mobilityGrade ?? null)
    );
  }

  hasAbsentTooth(tooth: Tooth): boolean {
    return this.hasFinding(tooth, 'MISSING');
  }

  toothCrownFill(tooth: Tooth): string {
    if (this.isProblem(tooth)) return 'var(--color-error)';
    if (this.hasFinding(tooth, 'CROWN')) return '#e0f2fe';
    if (this.isNotAssessed(tooth)) return '#f8f6ee';
    if (this.hasFinding(tooth, 'CARIES')) return 'var(--color-error)';
    return 'var(--color-success)';
  }

  toothRootFill(tooth: Tooth): string {
    if (this.hasFinding(tooth, 'ROOT_PROBLEM', 'PERIODONTITIS')) return 'var(--color-error)';
    if (this.isNotAssessed(tooth)) return '#f8f6ee';
    return 'var(--color-success)';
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

  private saveTooth(request: UpdatePatientToothRequest): void {
    const patientId = this.patientId();
    const current = this.selectedToothRecord();
    if (this.isSavingTooth()) return;
    if (!patientId || !current) {
      this.toothError.set('Acest dinte nu este disponibil pentru editare.');
      return;
    }

    this.isSavingTooth.set(true);
    this.toothError.set('');
    this.toothSaveMessage.set('');
    this.patientToothService
      .updatePatientTooth(patientId, current.toothId, request)
      .pipe(
        finalize(() => this.isSavingTooth.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updatedTooth) => {
          this.toothRecords.update((records) => ({
            ...records,
          [updatedTooth.toothNumber]: toToothRecord(updatedTooth),
          }));
          this.toothFindingsDraft.set(null);
          this.toothMobilityDraft.set(null);
          this.toothNotesDraft.set(updatedTooth.notes ?? '');
          this.toothSaveMessage.set(`Changes saved for tooth ${updatedTooth.toothNumber}`);
          this.changeDetector.detectChanges();
          this.refreshToothHistory(patientId);
        },
        error: (error) => {
          console.error('Failed to save patient tooth:', error);
          this.toothError.set(
            this.httpErrorService.message(error, 'Modificările nu s-au putut salva. Încearcă din nou.'),
          );
          this.changeDetector.detectChanges();
        },
      });
  }

  historyEventLabel(eventType: string): string {
    return historyEventLabel(eventType);
  }

  historyEventDescription(event: PatientToothHistoryResponse): string {
    return historyEventDescription(event);
  }

  historyEventDescriptionHtml(event: PatientToothHistoryResponse): string {
    return historyEventDescriptionHtml(event);
  }

  historyValueLabel(value: string | null | undefined): string {
    return historyValueLabel(value);
  }

  historyToothTypeLabel(type: ToothType | null | undefined): string {
    return historyToothTypeLabel(type);
  }

  previousToothHistoryPage(): void {
    this.toothHistoryPage.update((page) => Math.max(0, page - 1));
  }

  firstToothHistoryPage(): void {
    this.toothHistoryPage.set(0);
  }

  nextToothHistoryPage(): void {
    this.toothHistoryPage.update((page) =>
      Math.min(this.toothHistoryPageCount() - 1, page + 1),
    );
  }

  lastToothHistoryPage(): void {
    this.toothHistoryPage.set(this.toothHistoryPageCount() - 1);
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
          this.toothHistoryPage.set(0);
        }
      });
  }

  isMidline(tooth: Tooth, previousTooth?: Tooth): boolean {
    return toothIsMidline(tooth, previousTooth);
  }
}
