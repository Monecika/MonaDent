import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, filter, finalize, forkJoin, switchMap } from 'rxjs';
import { LucideDownload, LucidePlus, LucideStethoscope } from '@lucide/angular';
import {
  VisitDiagnosis,
  VisitProcedure,
  VisitResponse,
  TreatmentPlanItem,
  TreatmentPlanStatus,
  VisitToothAssessment,
} from '../../../../core/models/visit';
import { Container } from '../../../../components/container/container';
import { Popup } from '../../../../components/popup/popup';
import { Button } from '../../../../components/custom-inputs/button/button';
import { LocalizedDatePipe } from '../../../../core/pipes/localized-date-pipe';
import { VisitService } from '../../../../core/services/visit-service';
import { HttpErrorService } from '../../../../core/services/http-error-service';
import { ToothCondition, ToothRestoration } from '../../../../core/models/patient-tooth';
import { DoctorResponse } from '../../../../core/models/user';
import { UserService } from '../../../../core/services/user-service';
import { BranchStore } from '../../../../core/stores/branch-store';
import { DENTAL_DIAGNOSIS_PRESETS } from './dental-diagnosis-catalog';
import { PatientResponse } from '../../../../core/models/patient';
import { OrganizationService } from '../../../../core/services/organization-service';
import { PatientMedicalRecordPdfService } from '../../../../core/services/patient-medical-record-pdf-service';
import { CustomSelectInput, SelectOption } from '../../../../components/custom-inputs/custom-select-input/custom-select-input';
import { PatientToothResponse } from '../../../../core/models/patient-tooth';

@Component({
  selector: 'app-visits',
  imports: [Container, Popup, LocalizedDatePipe, LucideStethoscope, Button, LucidePlus, LucideDownload, NgTemplateOutlet, CustomSelectInput],
  templateUrl: './visits.html',
  styleUrl: './visits.css',
})
export class Visits {
  private readonly visitService = inject(VisitService);
  private readonly httpErrorService = inject(HttpErrorService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userService = inject(UserService);
  private readonly branchStore = inject(BranchStore);
  private readonly organizationService = inject(OrganizationService);
  private readonly pdfService = inject(PatientMedicalRecordPdfService);
  private readonly selectedBranch$ = toObservable(this.branchStore.selectedBranch);
  readonly visits = input<VisitResponse[]>([]);
  readonly patientId = input.required<string>();
  readonly patient = input.required<PatientResponse>();
  readonly teeth = input<PatientToothResponse[]>([]);
  readonly isLoading = input(false);
  readonly errorMessage = input('');
  readonly isListVisible = input(true);
  readonly openVisitRequest = input<{ visitId: string; requestId: number; toothNumber?: number } | null>(null);
  readonly create = output<void>();
  readonly clinicalRecordChanged = output<void>();
  readonly expandedVisitId = signal<string | null>(null);
  readonly diagnoses = signal<VisitDiagnosis[]>([]);
  readonly activePatientDiagnoses = signal<VisitDiagnosis[]>([]);
  readonly toothAssessments = signal<VisitToothAssessment[]>([]);
  readonly procedures = signal<VisitProcedure[]>([]);
  readonly treatmentPlan = signal<TreatmentPlanItem[]>([]);
  readonly recordsLoading = signal(false);
  readonly recordError = signal('');
  readonly savingDiagnosis = signal(false);
  readonly diagnosisValidationErrors = signal<string[]>([]);
  readonly procedureValidationErrors = signal<string[]>([]);
  readonly planValidationErrors = signal<string[]>([]);
  readonly savingAssessment = signal(false);
  readonly assessmentNote = signal('');
  readonly savingProcedure = signal(false);
  readonly savingPlanItem = signal(false);
  readonly exportingVisitId = signal<string | null>(null);
  readonly doctors = signal<DoctorResponse[]>([]);
  readonly diagnosisPresets = DENTAL_DIAGNOSIS_PRESETS;
  readonly selectedDiagnosisCategory = signal('');
  readonly selectedDiagnosisPresetCode = signal('');
  readonly selectedProcedurePresetCode = signal('');
  readonly selectedClassificationOption = signal('');
  readonly selectedClassification = signal('');
  readonly selectedClassificationSystem = signal('');
  readonly selectedPeriodontalStage = signal('');
  readonly selectedPeriodontalGrade = signal('');
  readonly diagnosisToothNumber = signal('');
  readonly procedureToothNumber = signal('');
  readonly planToothNumber = signal('');
  readonly diagnosisClinicianId = signal('');
  readonly procedureClinicianId = signal('');
  readonly diagnosisConditionValue = signal('');
  readonly procedureRestorationValue = signal('');
  readonly diagnosisAreaValue = signal('');
  readonly procedureAreaValue = signal('');
  readonly procedureDiagnosisId = signal('');
  readonly procedurePlanItemId = signal('');
  readonly planDiagnosisId = signal('');
  readonly planPriorityValue = signal('NORMAL');
  readonly planCategoryValue = signal('');
  readonly selectedToothNumber = signal<number | null>(null);
  readonly toothContextValue = computed(() => this.selectedToothNumber()?.toString() ?? '');
  readonly selectedToothAssessment = computed(() => this.toothAssessments().find(
    (assessment) => assessment.toothNumber === this.selectedToothNumber(),
  ) ?? null);
  readonly selectedVisit = computed(() => this.visits().find((visit) => visit.visitId === this.expandedVisitId()) ?? null);

  readonly sortedVisits = computed(() =>
    [...this.visits()].sort((a, b) => Date.parse(b.visitDate) - Date.parse(a.visitDate)),
  );

  readonly toothSelectOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Fără dinte specific · caz general' },
    ...this.teeth().map((tooth) => {
      const legacyConditions = (tooth.findings ?? []).filter((finding) =>
        !['FILLING', 'CROWN', 'IMPLANT'].includes(finding),
      ) as ToothCondition[];
      const conditions = tooth.conditions?.length
        && !(tooth.conditions.length === 1 && tooth.conditions[0] === 'NOT_ASSESSED' && legacyConditions.some((finding) => finding !== 'NOT_ASSESSED'))
        ? tooth.conditions
        : legacyConditions.length ? legacyConditions : ['NOT_ASSESSED' as ToothCondition];
      const status = conditions
        .filter((condition) => condition !== 'NOT_ASSESSED' && condition !== 'HEALTHY')
        .map((condition) => this.toothConditionLabel(condition))
        .join(', ') || (conditions.includes('HEALTHY') ? 'Sănătos' : 'Neevaluat');
      const dentition = tooth.toothType === 'PRIMARY' ? 'temporar' : 'permanent';
      return { value: String(tooth.toothNumber), label: `FDI ${tooth.toothNumber} · ${dentition} · ${status}` };
    }),
  ]);
  readonly doctorSelectOptions = computed<SelectOption[]>(() => this.doctors().map((doctor) => ({
    value: doctor.doctorId,
    label: `Dr. ${doctor.name} ${doctor.surname}`,
  })));
  readonly diagnosisCatalogOptions: SelectOption[] = this.diagnosisPresets.map((preset) => ({ value: preset.code, label: `${preset.code} · ${preset.name}` }));
  readonly availableDiagnosisOptions = computed(() => {
    const active = this.activePatientDiagnoses();
    const merged = [...this.diagnoses(), ...active].filter((diagnosis) => diagnosis.clinicalStatus === 'ACTIVE');
    return [...new Map(merged.map((diagnosis) => [diagnosis.diagnosisId, diagnosis])).values()];
  });
  readonly diagnosisCategoryOptions: SelectOption[] = [
    { value: 'CARIES', label: 'Carie dentară' }, { value: 'PULPAL', label: 'Afecțiune pulpară' },
    { value: 'PERIAPICAL', label: 'Afecțiune apicală' }, { value: 'PERIODONTAL', label: 'Afecțiune parodontală' },
    { value: 'TRAUMA', label: 'Traumatism dentar' }, { value: 'DEVELOPMENTAL', label: 'Anomalie de dezvoltare' },
    { value: 'OTHER', label: 'Alt diagnostic' },
  ];
  readonly toothConditionOptions: SelectOption[] = [
    { value: '', label: 'Nu schimba starea odontogramei' },
    { value: 'CARIES', label: 'Carie activă' }, { value: 'PULPITIS', label: 'Pulpită' },
    { value: 'PERIODONTITIS', label: 'Periodontită apicală' }, { value: 'PERIODONTAL_DISEASE', label: 'Boală parodontală' },
    { value: 'TRAUMA', label: 'Traumatism dentar' },
  ];
  readonly toothAreaOptions: SelectOption[] = [
    { value: '', label: 'Suprafața nu este specificată' },
    { value: 'Ocluzală', label: 'Ocluzală' }, { value: 'Incizală', label: 'Incizală' },
    { value: 'Mezială', label: 'Mezială' }, { value: 'Distală', label: 'Distală' },
    { value: 'Vestibulară / bucală', label: 'Vestibulară / bucală' },
    { value: 'Linguală / palatinală', label: 'Linguală / palatinală' },
    { value: 'Cervicală', label: 'Cervicală' }, { value: 'Radiculară / apicală', label: 'Radiculară / apicală' },
    { value: 'Mai multe suprafețe', label: 'Mai multe suprafețe' }, { value: 'Dinte complet', label: 'Dinte complet' },
  ];
  readonly restorationOptions: SelectOption[] = [
    { value: '', label: 'Nu actualiza restaurarea' },
    { value: 'FILLING', label: 'Plombă' }, { value: 'CROWN', label: 'Coroană' }, { value: 'IMPLANT', label: 'Implant' },
  ];
  readonly diagnosisClassificationOptions: Record<string, SelectOption[]> = {
    CARIES: [
      { value: 'MOLDOVA_TOPOGRAPHIC_CARIES|Stadiu de maculă', label: 'Stadiu de maculă · Moldova' },
      { value: 'MOLDOVA_TOPOGRAPHIC_CARIES|Carie superficială', label: 'Carie superficială · Moldova' },
      { value: 'MOLDOVA_TOPOGRAPHIC_CARIES|Carie medie', label: 'Carie medie · Moldova' },
      { value: 'MOLDOVA_TOPOGRAPHIC_CARIES|Carie profundă', label: 'Carie profundă · Moldova' },
      { value: 'ICDAS|Cod 1–2 · inițială', label: 'ICDAS · Cod 1–2 · inițială' },
      { value: 'ICDAS|Cod 3–4 · moderată', label: 'ICDAS · Cod 3–4 · moderată' },
      { value: 'ICDAS|Cod 5–6 · extinsă', label: 'ICDAS · Cod 5–6 · extinsă' },
    ],
    PULPAL: ['Pulpă normală', 'Pulpită reversibilă', 'Pulpită ireversibilă simptomatică', 'Pulpită ireversibilă asimptomatică', 'Necroză pulpară', 'Tratament endodontic inițiat', 'Tratament endodontic efectuat'].map((label) => ({ value: `AAE_PULPAL|${label}`, label })),
    PERIAPICAL: ['Țesuturi apicale normale', 'Periodontită apicală simptomatică', 'Periodontită apicală asimptomatică', 'Abces apical acut', 'Abces apical cronic', 'Osteită condensantă'].map((label) => ({ value: `AAE_PERIAPICAL|${label}`, label })),
    TRAUMA: ['Fractură de smalț', 'Fractură smalț-dentină', 'Fractură cu expunere pulpară', 'Fractură radiculară', 'Concuziune', 'Subluxație', 'Luxație extruzivă', 'Luxație laterală', 'Luxație intruzivă', 'Avulsie'].map((label) => ({ value: `IADT|${label}`, label })),
  };
  readonly periodontalStageOptions: SelectOption[] = ['I', 'II', 'III', 'IV'].map((stage) => ({ value: stage, label: `Stadiul ${stage}` }));
  readonly periodontalGradeOptions: SelectOption[] = ['A', 'B', 'C'].map((grade) => ({ value: grade, label: `Grad ${grade}` }));
  readonly planPriorityOptions: SelectOption[] = [
    { value: 'LOW', label: 'Prioritate scăzută' }, { value: 'NORMAL', label: 'Prioritate normală' },
    { value: 'HIGH', label: 'Prioritate ridicată' }, { value: 'URGENT', label: 'Urgent' },
  ];
  readonly planCategoryOptions: SelectOption[] = ['Preventivă', 'Restauratoare', 'Endodontică', 'Parodontală', 'Chirurgicală', 'Protetică', 'Traumatologică', 'Diagnostică', 'Altă intervenție'].map((label) => ({ value: label, label }));
  readonly planStatusOptions: SelectOption[] = [
    { value: 'PROPOSED', label: 'Propus' }, { value: 'ACCEPTED', label: 'Acceptat' },
    { value: 'SCHEDULED', label: 'Programat' }, { value: 'IN_PROGRESS', label: 'În desfășurare' },
    { value: 'COMPLETED', label: 'Finalizat' }, { value: 'DECLINED', label: 'Refuzat' }, { value: 'CANCELLED', label: 'Anulat' },
  ];
  readonly procedureTypeOptions: SelectOption[] = [
    { value: 'CONSULTATION', label: 'Consultație stomatologică' },
    { value: 'PROPHYLAXIS', label: 'Igienizare / profilaxie' },
    { value: 'RESTORATION', label: 'Restaurare directă / obturație' },
    { value: 'ENDODONTIC', label: 'Tratament endodontic' },
    { value: 'EXTRACTION', label: 'Extracție dentară' },
    { value: 'PROSTHETIC', label: 'Tratament protetic' },
    { value: 'PERIODONTAL', label: 'Tratament parodontal' },
    { value: 'TRAUMA', label: 'Tratament pentru traumatism' },
    { value: 'SURGICAL', label: 'Intervenție chirurgicală' },
    { value: 'OTHER', label: 'Altă procedură' },
  ];
  readonly procedureDiagnosisOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Nu asocia un diagnostic' },
    ...this.availableDiagnosisOptions().map((diagnosis) => ({
      value: diagnosis.diagnosisId,
      label: `${diagnosis.diagnosisName}${diagnosis.toothNumber ? ` · dintele ${diagnosis.toothNumber}` : ''}`,
    })),
  ]);
  readonly treatmentPlanOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Nu închide un element din plan' },
    ...this.treatmentPlan()
      .filter((item) => !['COMPLETED', 'DECLINED', 'CANCELLED'].includes(item.status))
      .map((item) => ({ value: item.itemId, label: `${item.name}${item.toothNumber ? ` · dintele ${item.toothNumber}` : ''}` })),
  ]);
  readonly planDiagnosisOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Fără diagnostic asociat' },
    ...this.availableDiagnosisOptions().map((diagnosis) => ({
      value: diagnosis.diagnosisId,
      label: `${diagnosis.diagnosisName}${diagnosis.toothNumber ? ` · dintele ${diagnosis.toothNumber}` : ''}`,
    })),
  ]);

  constructor() {
    effect(() => {
      const request = this.openVisitRequest();
      if (request) this.loadRecords(request.visitId, request.toothNumber);
    });
    this.branchStore.loadBranches();
    this.selectedBranch$
      .pipe(
        filter((branch) => branch !== null),
        switchMap((branch) => this.userService.getDoctors(branch.branchId).pipe(
          catchError((error) => {
            this.recordError.set(this.httpErrorService.message(error, 'Medicii nu s-au putut încărca.'));
            return EMPTY;
          }),
        )),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((doctors) => this.doctors.set(doctors));
  }

  visitStatusLabel(status: VisitResponse['status']): string {
    return status === 'IN_PROGRESS' ? 'În desfășurare' : 'Finalizată';
  }

  toothConditionLabel(condition: ToothCondition | null | undefined): string {
    if (!condition) return '';
    const labels: Record<ToothCondition, string> = {
      NOT_ASSESSED: 'Neevaluat', HEALTHY: 'Sănătos', MISSING: 'Lipsește',
      CARIES: 'Carie', PULPITIS: 'Pulpită', PERIODONTITIS: 'Periodontită',
      PERIODONTAL_DISEASE: 'Boală parodontală', ROOT_PROBLEM: 'Afectare radiculară', TRAUMA: 'Traumă',
    };
    return labels[condition];
  }

  restorationLabel(restoration: ToothRestoration | null | undefined): string {
    if (!restoration) return '';
    const labels: Record<ToothRestoration, string> = {
      FILLING: 'Plombă', CROWN: 'Coroană', IMPLANT: 'Implant',
    };
    return labels[restoration];
  }

  toggleRecords(visitId: string): void {
    if (this.expandedVisitId() === visitId) {
      this.closeRecords();
      return;
    }
    this.loadRecords(visitId);
  }

  closeRecords(): void {
    this.expandedVisitId.set(null);
    this.selectedToothNumber.set(null);
  }

  setToothContext(value: string): void {
    const number = value ? Number(value) : null;
    this.selectedToothNumber.set(number);
    const toothValue = number?.toString() ?? '';
    this.diagnosisToothNumber.set(toothValue);
    this.procedureToothNumber.set(toothValue);
    this.planToothNumber.set(toothValue);
    this.diagnosisValidationErrors.update((errors) => errors.filter((error) => error !== 'diagnosisTooth'));
    this.procedureValidationErrors.update((errors) => errors.filter((error) => error !== 'procedureTooth'));
    this.assessmentNote.set(this.toothAssessments().find((item) => item.toothNumber === number)?.notes ?? '');
  }

  focusAssessmentTooth(toothNumber: number): void {
    this.setToothContext(String(toothNumber));
  }

  saveToothAssessment(visitId: string, visitDate: string): void {
    const toothNumber = this.selectedToothNumber();
    if (!toothNumber || this.savingAssessment()) {
      this.recordError.set('Selectează dintele examinat înainte de a salva evaluarea.');
      return;
    }
    this.savingAssessment.set(true);
    this.recordError.set('');
    this.visitService.saveToothAssessment(visitId, {
      toothNumber,
      assessedAt: visitDate,
      ...(this.assessmentNote().trim() ? { notes: this.assessmentNote().trim() } : {}),
    }).pipe(finalize(() => this.savingAssessment.set(false)), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (assessment) => {
        this.toothAssessments.update((items) => [assessment, ...items.filter((item) => item.toothNumber !== assessment.toothNumber)]);
        this.clinicalRecordChanged.emit();
      },
      error: (error) => this.recordError.set(this.httpErrorService.message(error, 'Evaluarea dintelui nu s-a putut salva.')),
    });
  }

  downloadVisit(visit: VisitResponse): void {
    if (this.exportingVisitId()) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.recordError.set('Fereastra pentru descărcarea PDF nu s-a deschis. Permite ferestrele pop-up și încearcă din nou.');
      return;
    }
    printWindow.document.write('<!doctype html><title>Se pregătește fișa vizitei</title><p>Se pregătește fișa vizitei…</p>');
    this.exportingVisitId.set(visit.visitId);
    this.recordError.set('');
    forkJoin({
      organization: this.organizationService.getOrganization(),
      diagnoses: this.visitService.getDiagnoses(visit.visitId),
      procedures: this.visitService.getProcedures(visit.visitId),
      treatmentPlan: this.visitService.getTreatmentPlan(this.patientId()),
      toothAssessments: this.visitService.getToothAssessments(visit.visitId),
    }).pipe(
      catchError((error) => {
        printWindow.close();
        this.recordError.set(this.httpErrorService.message(error, 'Fișa PDF a vizitei nu s-a putut pregăti.'));
        return EMPTY;
      }),
      finalize(() => this.exportingVisitId.set(null)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ organization, diagnoses, procedures, treatmentPlan, toothAssessments }) => {
      if (printWindow.closed) return;
      if (!organization.name.trim() || !organization.idno.trim()) {
        printWindow.close();
        this.recordError.set('Completează denumirea organizației și IDNO înainte de a genera fișa medicală.');
        return;
      }
      this.pdfService.writeVisitPrintView(
        printWindow,
        this.patient(),
        organization,
        visit,
        diagnoses,
        procedures,
        treatmentPlan.filter((item) => item.sourceVisitId === visit.visitId),
        toothAssessments,
      );
    });
  }

  private loadRecords(visitId: string, toothNumber?: number): void {
    this.expandedVisitId.set(visitId);
    this.selectedToothNumber.set(toothNumber ?? null);
    this.toothAssessments.set([]);
    this.assessmentNote.set('');
    const toothValue = toothNumber ? String(toothNumber) : '';
    this.diagnosisToothNumber.set(toothValue);
    this.procedureToothNumber.set(toothValue);
    this.planToothNumber.set(toothValue);
    this.diagnosisConditionValue.set('');
    this.diagnosisAreaValue.set('');
    this.procedureAreaValue.set('');
    this.procedureRestorationValue.set('');
    this.procedureDiagnosisId.set('');
    this.procedurePlanItemId.set('');
    this.planDiagnosisId.set('');
    this.diagnosisClinicianId.set('');
    this.procedureClinicianId.set('');
    this.planPriorityValue.set('NORMAL');
    this.planCategoryValue.set('');
    this.selectedDiagnosisCategory.set('');
    this.selectedDiagnosisPresetCode.set('');
    this.selectedProcedurePresetCode.set('');
    this.selectedClassificationOption.set('');
    this.selectedClassification.set('');
    this.selectedClassificationSystem.set('');
    this.selectedPeriodontalStage.set('');
    this.selectedPeriodontalGrade.set('');
    this.recordsLoading.set(true);
    this.recordError.set('');
    forkJoin({
      diagnoses: this.visitService.getDiagnoses(visitId),
      activeDiagnoses: this.visitService.getActiveDiagnoses(this.patientId()),
      procedures: this.visitService.getProcedures(visitId),
      treatmentPlan: this.visitService.getTreatmentPlan(this.patientId()),
      toothAssessments: this.visitService.getToothAssessments(visitId),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ diagnoses, activeDiagnoses, procedures, treatmentPlan, toothAssessments }) => {
        const visitPlan = treatmentPlan.filter((item) => item.sourceVisitId === visitId);
        this.activePatientDiagnoses.set(activeDiagnoses);
        this.diagnoses.set(this.mergeDiagnoses(diagnoses, activeDiagnoses));
        this.procedures.set(procedures);
        this.treatmentPlan.set(visitPlan);
        this.toothAssessments.set(toothAssessments);
        if (!toothNumber) {
          const linkedTooth = diagnoses.find((item) => item.toothNumber)?.toothNumber
            ?? procedures.find((item) => item.toothNumber)?.toothNumber
            ?? visitPlan.find((item) => item.toothNumber)?.toothNumber
            ?? toothAssessments[0]?.toothNumber
            ?? null;
          if (linkedTooth) this.setToothContext(String(linkedTooth));
        }
        this.assessmentNote.set(toothAssessments.find((item) => item.toothNumber === this.selectedToothNumber())?.notes ?? '');
        this.recordsLoading.set(false);
      },
      error: (error) => {
        this.recordError.set(this.httpErrorService.message(error, 'Fișa clinică nu s-a putut încărca.'));
        this.recordsLoading.set(false);
      },
    });
  }

  private mergeDiagnoses(...groups: VisitDiagnosis[][]): VisitDiagnosis[] {
    return [...new Map(groups.flat().map((diagnosis) => [diagnosis.diagnosisId, diagnosis])).values()]
      .sort((a, b) => Date.parse(b.diagnosedAt) - Date.parse(a.diagnosedAt));
  }

  selectDiagnosisPreset(code: string, nameField: HTMLInputElement, codeField: HTMLInputElement, systemField: HTMLInputElement): void {
    const preset = this.diagnosisPresets.find((item) => item.code === code);
    if (!preset) return;
    nameField.value = preset.name;
    this.diagnosisCategoryChanged(preset.category, codeField, systemField);
    this.selectedDiagnosisPresetCode.set(code);
    this.selectedClassification.set('');
    this.selectedClassificationSystem.set('');
    codeField.value = preset.code;
    systemField.value = preset.codeSystem;
  }

  selectProcedurePreset(code: string, nameField: HTMLInputElement): void {
    this.selectedProcedurePresetCode.set(code);
    const option = this.procedureTypeOptions.find((item) => item.value === code);
    if (option && code !== 'OTHER') nameField.value = option.label;
    if (code === 'OTHER') nameField.value = '';
  }

  diagnosisCategoryChanged(category: string, codeField: HTMLInputElement, systemField: HTMLInputElement): void {
    this.selectedDiagnosisCategory.set(category);
    const categoryCondition: Record<string, ToothCondition> = {
      CARIES: 'CARIES',
      PULPAL: 'PULPITIS',
      PERIAPICAL: 'PERIODONTITIS',
      PERIODONTAL: 'PERIODONTAL_DISEASE',
      TRAUMA: 'TRAUMA',
    };
    this.diagnosisConditionValue.set(categoryCondition[category] ?? '');
    this.selectedDiagnosisPresetCode.set('');
    this.selectedClassification.set('');
    this.selectedClassificationSystem.set('');
    this.selectedClassificationOption.set('');
    this.selectedPeriodontalStage.set('');
    this.selectedPeriodontalGrade.set('');
    this.diagnosisValidationErrors.set([]);
    codeField.value = '';
    systemField.value = '';
  }

  classificationChanged(select: HTMLSelectElement): void {
    const values = Array.from(select.selectedOptions).map((option) => option.value).filter(Boolean);
    const selections = values.map((value) => value.split('|'));
    this.selectedClassificationSystem.set(selections[0]?.[0] ?? '');
    this.selectedClassification.set(selections.map((selection) => selection.slice(1).join('|')).join(' · '));
  }

  classificationValueChanged(value: string): void {
    this.selectedClassificationOption.set(value);
    const [system, ...label] = value.split('|');
    this.selectedClassificationSystem.set(system ?? '');
    this.selectedClassification.set(label.join('|'));
    this.diagnosisValidationErrors.update((errors) => errors.filter((error) => error !== 'diagnosisClassification'));
  }

  periodontalClassificationChanged(kind: 'stage' | 'grade', value: string): void {
    if (kind === 'stage') this.selectedPeriodontalStage.set(value);
    else this.selectedPeriodontalGrade.set(value);
    this.diagnosisValidationErrors.update((errors) => errors.filter((error) => error !== (kind === 'stage' ? 'periodontalStage' : 'periodontalGrade')));
    this.selectedClassificationSystem.set('EFP_2017');
    this.selectedClassification.set([
      this.selectedPeriodontalStage() ? `Stadiul ${this.selectedPeriodontalStage()}` : '',
      this.selectedPeriodontalGrade() ? `Grad ${this.selectedPeriodontalGrade()}` : '',
    ].filter(Boolean).join(' · '));
  }

  clearDiagnosisValidationError(field: string): void {
    this.diagnosisValidationErrors.update((errors) => errors.filter((error) => error !== field));
  }

  clearProcedureValidationError(field: string): void {
    this.procedureValidationErrors.update((errors) => errors.filter((error) => error !== field));
  }

  addDiagnosis(visitId: string, visitDate: string, form: HTMLFormElement, name: string, code: string, codeSystem: string, area: string, notes: string): void {
    if (this.savingDiagnosis()) return;
    const category = this.selectedDiagnosisCategory();
    const tooth = this.diagnosisToothNumber();
    const condition = this.diagnosisConditionValue();
    const errors: string[] = [];
    if (!name.trim()) errors.push('diagnosisName');
    if (!category) errors.push('diagnosisCategory');
    if (['CARIES', 'PULPAL', 'PERIAPICAL', 'TRAUMA'].includes(category) && !tooth) errors.push('diagnosisTooth');
    if (tooth && !condition) errors.push('diagnosisCondition');
    if (condition && !tooth) errors.push('diagnosisTooth');
    if (category === 'CARIES' && !this.selectedClassification()) errors.push('diagnosisClassification');
    if (category === 'CARIES' && !this.diagnosisAreaValue()) errors.push('diagnosisArea');
    if (category === 'TRAUMA' && !this.selectedClassification()) errors.push('diagnosisClassification');
    if (category === 'PERIODONTAL' && !this.selectedPeriodontalStage()) errors.push('periodontalStage');
    if (category === 'PERIODONTAL' && !this.selectedPeriodontalGrade()) errors.push('periodontalGrade');
    this.diagnosisValidationErrors.set(errors);
    if (errors.length) {
      this.recordError.set('Completează câmpurile marcate cu roșu înainte de salvare.');
      return;
    }
    const expectedCondition: Record<string, ToothCondition> = {
      CARIES: 'CARIES', PULPAL: 'PULPITIS', PERIAPICAL: 'PERIODONTITIS',
      PERIODONTAL: 'PERIODONTAL_DISEASE', TRAUMA: 'TRAUMA',
    };
    if (expectedCondition[category] && condition !== expectedCondition[category]) {
      this.diagnosisValidationErrors.set(['diagnosisCondition']);
      this.recordError.set('Starea odontogramei trebuie să corespundă categoriei diagnosticului.');
      return;
    }
    this.savingDiagnosis.set(true);
    this.recordError.set('');
    this.visitService.addDiagnosis(visitId, {
      diagnosisName: name.trim(),
      ...(code.trim() ? { diagnosisCode: code.trim() } : {}),
      ...(codeSystem.trim() ? { codeSystem: codeSystem.trim() } : {}),
      diagnosedAt: visitDate,
      ...(this.diagnosisClinicianId() ? { diagnosedBy: this.diagnosisClinicianId() } : {}),
      ...(isToothCondition(condition) ? { toothCondition: condition } : {}),
      ...(tooth.trim() ? { toothNumber: Number(tooth) } : {}),
      ...(this.selectedClassification().trim() ? { classification: this.selectedClassification().trim() } : {}),
      ...(this.selectedClassificationSystem().trim() ? { classificationSystem: this.selectedClassificationSystem().trim() } : {}),
      ...(category.trim() ? { diagnosisCategory: category.trim() } : {}),
      ...([this.diagnosisAreaValue(), area.trim()].filter(Boolean).length ? { affectedArea: [this.diagnosisAreaValue(), area.trim()].filter(Boolean).join(' · ') } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (diagnosis) => {
        this.diagnoses.update((items) => [diagnosis, ...items]);
        this.diagnosisValidationErrors.set([]);
        this.clinicalRecordChanged.emit();
        this.selectedDiagnosisCategory.set('');
        this.selectedDiagnosisPresetCode.set('');
        this.selectedClassification.set('');
        this.selectedClassificationSystem.set('');
        this.selectedClassificationOption.set('');
        this.selectedPeriodontalStage.set('');
        this.selectedPeriodontalGrade.set('');
        this.diagnosisConditionValue.set('');
        this.diagnosisAreaValue.set('');
        this.diagnosisClinicianId.set('');
        form.reset();
        this.savingDiagnosis.set(false);
      },
      error: (error) => {
        this.recordError.set(this.httpErrorService.message(error, 'Diagnosticul nu s-a putut salva.'));
        this.savingDiagnosis.set(false);
      },
    });
  }

  resolveDiagnosis(visitId: string, diagnosisId: string): void {
    this.visitService.resolveDiagnosis(visitId, diagnosisId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resolved) => {
        this.diagnoses.update((items) => items.map((item) => item.diagnosisId === diagnosisId ? resolved : item));
        this.activePatientDiagnoses.update((items) => items.map((item) => item.diagnosisId === diagnosisId ? resolved : item));
        this.clinicalRecordChanged.emit();
      },
      error: (error) => this.recordError.set(this.httpErrorService.message(error, 'Diagnosticul nu s-a putut marca drept rezolvat.')),
    });
  }

  addTreatmentPlanItem(visitId: string, form: HTMLFormElement, name: string, area: string, notes: string): void {
    if (this.savingPlanItem()) return;
    this.planValidationErrors.set(name.trim() ? [] : ['planName']);
    if (!name.trim()) {
      this.recordError.set('Completează tratamentul propus înainte de salvare.');
      return;
    }
    const diagnosisId = this.planDiagnosisId();
    const tooth = this.planToothNumber();
    const category = this.planCategoryValue();
    const priority = this.planPriorityValue();
    this.savingPlanItem.set(true);
    this.visitService.addTreatmentPlanItem(visitId, {
      name: name.trim(),
      ...(diagnosisId ? { diagnosisId } : {}),
      ...(tooth.trim() ? { toothNumber: Number(tooth) } : {}),
      ...(category ? { category } : {}),
      ...(priority ? { priority: priority as TreatmentPlanItem['priority'] } : {}),
      ...([this.procedureAreaValue(), area.trim()].filter(Boolean).length ? { affectedArea: [this.procedureAreaValue(), area.trim()].filter(Boolean).join(' · ') } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (item) => {
        this.treatmentPlan.update((items) => [item, ...items]);
        form.reset();
        this.savingPlanItem.set(false);
      },
      error: (error) => {
        this.recordError.set(this.httpErrorService.message(error, 'Tratamentul planificat nu s-a putut salva.'));
        this.savingPlanItem.set(false);
      },
    });
  }

  updatePlanStatus(itemId: string, value: string): void {
    if (!this.planStatusOptions.some((option) => option.value === value)) return;
    const status = value as TreatmentPlanStatus;
    this.visitService.updateTreatmentPlanStatus(itemId, status).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => this.treatmentPlan.update((items) => items.map((item) => item.itemId === itemId ? updated : item)),
      error: (error) => this.recordError.set(this.httpErrorService.message(error, 'Starea tratamentului nu s-a putut actualiza.')),
    });
  }

  planStatusLabel(status: TreatmentPlanStatus): string {
    const labels: Record<TreatmentPlanStatus, string> = {
      PROPOSED: 'Propus', ACCEPTED: 'Acceptat', SCHEDULED: 'Programat', IN_PROGRESS: 'În desfășurare',
      COMPLETED: 'Finalizat', DECLINED: 'Refuzat', CANCELLED: 'Anulat',
    };
    return labels[status];
  }

  addProcedure(visitId: string, visitDate: string, form: HTMLFormElement, name: string, area: string, materials: string, notes: string): void {
    if (this.savingProcedure()) return;
    const restoration = this.procedureRestorationValue();
    const tooth = this.procedureToothNumber();
    const diagnosisId = this.procedureDiagnosisId();
    const planItemId = this.procedurePlanItemId();
    const errors = [...(!name.trim() ? ['procedureName'] : []), ...(restoration && !tooth ? ['procedureTooth'] : [])];
    this.procedureValidationErrors.set(errors);
    if (errors.length) {
      this.recordError.set('Completează câmpurile marcate cu roșu înainte de salvare.');
      return;
    }
    this.savingProcedure.set(true);
    this.recordError.set('');
    this.visitService.addProcedure(visitId, {
      procedureName: name.trim(),
      performedAt: visitDate,
      ...(this.procedureClinicianId() ? { performedBy: this.procedureClinicianId() } : {}),
      ...(diagnosisId ? { diagnosisId } : {}),
      ...(planItemId ? { treatmentPlanItemId: planItemId } : {}),
      ...(isToothRestoration(restoration) ? { resultingRestoration: restoration } : {}),
      ...(tooth.trim() ? { toothNumber: Number(tooth) } : {}),
      ...(area.trim() ? { affectedArea: area.trim() } : {}),
      ...(materials.trim() ? { materials: materials.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (procedure) => {
        this.procedures.update((items) => [procedure, ...items]);
        this.procedureValidationErrors.set([]);
        if (planItemId) {
          this.treatmentPlan.update((items) => items.map((item) => item.itemId === planItemId ? { ...item, status: 'COMPLETED' } : item));
        }
        if (restoration === 'IMPLANT' || (restoration && diagnosisId)) {
          forkJoin({
            visitDiagnoses: this.visitService.getDiagnoses(visitId),
            activeDiagnoses: this.visitService.getActiveDiagnoses(this.patientId()),
          }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: ({ visitDiagnoses, activeDiagnoses }) => {
              this.activePatientDiagnoses.set(activeDiagnoses);
              this.diagnoses.set(this.mergeDiagnoses(visitDiagnoses, activeDiagnoses));
            },
            error: () => undefined,
          });
        }
        this.clinicalRecordChanged.emit();
        form.reset();
        this.selectedProcedurePresetCode.set('');
        this.procedureClinicianId.set('');
        this.procedureDiagnosisId.set('');
        this.procedurePlanItemId.set('');
        this.procedureRestorationValue.set('');
        this.procedureAreaValue.set('');
        this.savingProcedure.set(false);
      },
      error: (error) => {
        this.recordError.set(this.httpErrorService.message(error, 'Procedura nu s-a putut salva.'));
        this.savingProcedure.set(false);
      },
    });
  }
}

function isToothCondition(value: string): value is ToothCondition {
  return ['NOT_ASSESSED', 'HEALTHY', 'CARIES', 'PULPITIS', 'PERIODONTITIS', 'PERIODONTAL_DISEASE', 'ROOT_PROBLEM', 'TRAUMA', 'MISSING'].includes(value);
}

function isToothRestoration(value: string): value is ToothRestoration {
  return ['FILLING', 'CROWN', 'IMPLANT'].includes(value);
}
