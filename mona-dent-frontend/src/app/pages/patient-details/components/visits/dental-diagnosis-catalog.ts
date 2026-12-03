export interface DentalDiagnosisPreset {
  code: string;
  name: string;
  category: string;
  codeSystem: 'CIM-10 (WHO)';
}

/** Starter coding aid based on WHO ICD-10. The clinician confirms each diagnosis and code. */
export const DENTAL_DIAGNOSIS_PRESETS: DentalDiagnosisPreset[] = [
  { code: 'K02.0', name: 'Carie limitată la smalț', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K02.1', name: 'Carie dentinară', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K02.2', name: 'Carie de cement', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K02.3', name: 'Carie dentară stabilizată', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K02.8', name: 'Altă carie dentară precizată', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K02.9', name: 'Carie dentară nespecificată', category: 'CARIES', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.0', name: 'Pulpită', category: 'PULPAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.1', name: 'Necroza pulpei', category: 'PULPAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.2', name: 'Degenerarea pulpei', category: 'PULPAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.4', name: 'Periodontită apicală acută de origine pulpară', category: 'PERIAPICAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.5', name: 'Periodontită apicală cronică', category: 'PERIAPICAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.6', name: 'Abces periapical cu fistulă', category: 'PERIAPICAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.7', name: 'Abces periapical fără fistulă', category: 'PERIAPICAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K04.8', name: 'Chist radicular', category: 'PERIAPICAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.0', name: 'Gingivită acută', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.1', name: 'Gingivită cronică', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.2', name: 'Periodontită acută / abces parodontal', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.3', name: 'Periodontită cronică', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.5', name: 'Altă boală parodontală', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K05.6', name: 'Boală parodontală nespecificată', category: 'PERIODONTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'S02.5', name: 'Fractură dentară traumatică', category: 'TRAUMA', codeSystem: 'CIM-10 (WHO)' },
  { code: 'S03.2', name: 'Luxația unui dinte', category: 'TRAUMA', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K01.1', name: 'Dinte inclus', category: 'DEVELOPMENTAL', codeSystem: 'CIM-10 (WHO)' },
  { code: 'K00.6', name: 'Tulburări de erupție dentară', category: 'DEVELOPMENTAL', codeSystem: 'CIM-10 (WHO)' },
];
