import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { registeredPatients } from '../data/accounts';
import type { BookingIntent, DuplicateField, PatientRecord } from '../types/medilink';
import { generatePatientId, normalizeMobile } from '../utils/validation';

interface AuthContextValue {
  patient: PatientRecord | null;
  intent: BookingIntent | null;
  setIntent: (intent: BookingIntent | null) => void;
  findById: (id: string) => PatientRecord | null;
  findByNicDob: (nic: string, dob: string) => PatientRecord | null;
  findDuplicates: (data: {email: string;nic: string;mobile: string;}) => DuplicateField[];
  registerPatient: (data: Omit<PatientRecord, 'id'>) => PatientRecord;
  signIn: (patient: PatientRecord) => void;
  signOut: () => void;
  isFirstLogin: (id: string) => boolean;
  completeFirstLogin: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: {children: React.ReactNode;}) {
  const [patients, setPatients] = useState<PatientRecord[]>(registeredPatients);
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [intent, setIntent] = useState<BookingIntent | null>(null);
  const [newPatientIds, setNewPatientIds] = useState<string[]>([]);

  const findById = useCallback((id: string) => patients.find((p) => p.id === id) ?? null, [patients]);

  const findByNicDob = useCallback(
    (nic: string, dob: string) => patients.find((p) => p.nic.toUpperCase() === nic.trim().toUpperCase() && p.dob === dob) ?? null,
    [patients]
  );

  const findDuplicates = useCallback(
    ({ email, nic, mobile }: {email: string;nic: string;mobile: string;}) => {
      const fields: DuplicateField[] = [];
      if (patients.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())) fields.push('email');
      if (patients.some((p) => p.nic.toUpperCase() === nic.trim().toUpperCase())) fields.push('nic');
      if (patients.some((p) => normalizeMobile(p.mobile) === normalizeMobile(mobile))) fields.push('mobile');
      return fields;
    },
    [patients]
  );

  const registerPatient = useCallback(
    (data: Omit<PatientRecord, 'id'>) => {
      const record: PatientRecord = { ...data, id: generatePatientId(patients.map((p) => p.id)) };
      setPatients((list) => [...list, record]);
      setNewPatientIds((ids) => [...ids, record.id]);
      return record;
    },
    [patients]
  );

  const value = useMemo(
    () => ({
      patient,
      intent,
      setIntent,
      findById,
      findByNicDob,
      findDuplicates,
      registerPatient,
      signIn: setPatient,
      signOut: () => setPatient(null),
      isFirstLogin: (id: string) => newPatientIds.includes(id),
      completeFirstLogin: (id: string) => setNewPatientIds((ids) => ids.filter((x) => x !== id))
    }),
    [patient, intent, findById, findByNicDob, findDuplicates, registerPatient, newPatientIds]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}