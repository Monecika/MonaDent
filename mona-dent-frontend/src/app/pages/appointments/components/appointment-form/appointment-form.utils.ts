import { CreatePatientRequest, PatientGender } from '../../../../core/models/patient';
import { AppointmentStatus } from '../../../../core/models/appointment';

export interface AppointmentFormValues {
  isPatientNotRegistered: boolean;
  patientId: string;
  newPatientName: string;
  newPatientSurname: string;
  newPatientDateOfBirth: string;
  newPatientGender: PatientGender | '';
  newPatientHomeAddress: string;
  newPatientAllergies: string;
  newPatientDiseases: string;
  newPatientProfession: string;
  newPatientPhone: string;
  selectedDate: Date;
  duration: string;
  time: string;
  doctorId: string;
  reason: string;
  notes: string;
  status: AppointmentStatus;
}

export interface PreparedAppointmentForm {
  appointmentDate: Date;
  durationMinutes: number;
  newPatient?: CreatePatientRequest;
}

export type AppointmentFormPreparation =
  | { value: PreparedAppointmentForm; error: null }
  | { value: null; error: string };

export function prepareAppointmentForm(values: AppointmentFormValues): AppointmentFormPreparation {
  const appointmentDate = new Date(values.selectedDate);
  const [hours, minutes] = values.time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return { value: null, error: 'Selectează o oră validă pentru programare.' };
  }
  appointmentDate.setHours(hours, minutes, 0, 0);

  const durationMinutes = Number(values.duration);
  if (
    Number.isNaN(appointmentDate.getTime()) ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return { value: null, error: 'Selectează o dată și o durată valide pentru programare.' };
  }

  let newPatient: CreatePatientRequest | undefined;
  if (values.isPatientNotRegistered) {
    const today = new Date();
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (values.newPatientDateOfBirth > todayString) {
      return { value: null, error: 'Data nașterii nu poate fi în viitor.' };
    }

    const name = values.newPatientName.trim();
    const surname = values.newPatientSurname.trim();
    const phone = values.newPatientPhone.trim();
    const homeAddress = values.newPatientHomeAddress.trim();
    const gender = values.newPatientGender;
    if (!name || !surname || !phone || !homeAddress || !gender) {
      return { value: null, error: 'Completează toate câmpurile obligatorii ale pacientului.' };
    }

    newPatient = {
      name,
      surname,
      dateOfBirth: values.newPatientDateOfBirth,
      gender,
      homeAddress,
      allergies: values.newPatientAllergies.trim(),
      diseases: values.newPatientDiseases.trim(),
      profession: values.newPatientProfession.trim(),
      phone,
    };
  }

  return { value: { appointmentDate, durationMinutes, newPatient }, error: null };
}
