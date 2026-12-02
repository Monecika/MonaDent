export interface PatientDataImportResult {
  profilesCreated: number;
  profilesReused: number;
  appointments: number;
  visits: number;
  teeth: number;
  historyEvents: number;
  filesNotRestored: number;
  failures: string[];
}
