export interface VisitRecord {
  diagnosis: string;
  symptoms?: string;
  treatment?: string;
  doctorNotes?: string;
  labTestResults?: string;
  recommendations?: string;
  temperature?: number | null;
  bloodPressureSystolic?: number | null;
  bloodPressureDiastolic?: number | null;
  heartRate?: number | null;
  weight?: number | null;
  height?: number | null;
  followUpDate?: string | null;
}

export interface NewPrescription {
  medicationName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions?: string;
  notes?: string;
}

export interface VisitPrescription extends NewPrescription {
  publicId: string;
  prescribedDate: string;
  isActive: boolean;
}

/** What a patient sees: no private doctor notes. */
export interface PatientVisit {
  appointmentDate: string;
  startTime: string;
  status: string;
  reason?: string;
  doctorName: string;
  record: VisitRecord | null;
  prescriptions: VisitPrescription[];
}

export interface Visit {
  appointmentPublicId: string;
  appointmentDate: string;
  startTime: string;
  status: string;
  reason?: string;
  patientPublicId: string;
  patientName: string;
  allergies?: string;
  canWrite: boolean;
  record: VisitRecord | null;
  prescriptions: VisitPrescription[];
}
