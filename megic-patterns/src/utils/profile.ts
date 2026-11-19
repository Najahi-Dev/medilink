import type { PatientProfile, PatientRecord } from '../types/medilink';

const completionFields: (keyof PatientProfile)[] = [
'name', 'dob', 'gender', 'nic', 'address', 'city', 'mobile', 'altPhone', 'emergencyName', 'emergencyPhone', 'preferredClinic', 'language'];


export function profileCompletion(profile: PatientProfile) {
  const filled = completionFields.filter((f) => String(profile[f] ?? '').trim() !== '').length;
  return Math.round(filled / completionFields.length * 100);
}

export function profileFromRecord(record: PatientRecord, demo: boolean): PatientProfile {
  return {
    name: record.name,
    email: record.email,
    dob: record.dob ?? '',
    gender: record.gender ?? '',
    nic: record.nic,
    address: '',
    city: demo ? 'Colombo' : '',
    mobile: record.mobile,
    altPhone: '',
    emergencyName: '',
    emergencyPhone: '',
    preferredClinic: demo ? 'riverside' : '',
    language: demo ? 'English' : '',
    consultType: 'in-person',
    channels: ['sms', 'email'],
    timeOfDay: demo ? 'morning' : 'any'
  };
}