import type { PatientRecord, StaffAccount } from '../types/medilink';

export const registeredPatients: PatientRecord[] = [
{ id: '20481736', name: 'Hannah Lim', email: 'hannah.lim@gmail.com', nic: '199254301234', mobile: '0771234567', dob: '1992-02-12', gender: 'Female' },
{ id: '31570928', name: 'Ruwan Perera', email: 'ruwan.perera@outlook.com', nic: '853421987V', mobile: '0712345678', dob: '1985-12-07', gender: 'Male' }];


export const staffAccounts: StaffAccount[] = [
{ email: 'a.hart@medilink.health', name: 'Dr. Amelia Hart', role: 'Doctor', workspace: 'MediLink Riverside', temporary: false },
{ email: 'm.bell@medilink.health', name: 'Marcus Bell', role: 'Reception Staff', workspace: 'MediLink Northgate', temporary: false },
{ email: 'p.nair@medilink.health', name: 'Priya Nair', role: 'Clinic Admin', workspace: 'MediLink Riverside', temporary: false },
{ email: 'n.silva@medilink.health', name: 'Nadeesha Silva', role: 'Reception Staff', workspace: 'MediLink Harbour Point', temporary: true }];


export const superAdminAccounts = [
{ email: 'd.ortiz@medilink.health', name: 'Daniel Ortiz', mfaEnrolled: true },
{ email: 's.fernando@medilink.health', name: 'Shanika Fernando', mfaEnrolled: false }];


export const TEMPORARY_PASSWORD = 'Temp@1234';

export const mfaSecret = 'JBSW Y3DP EHPK 3PXP K3YT';

export const backupCodes = [
'4F7K-9QZD', 'M2XR-8TLP', 'B6WN-3HCV', 'Q9JD-5RKE', 'T1YG-7MPA',
'H8CS-2VNB', 'L5PZ-6WQX', 'R3EK-9DJT', 'V7NA-4GSH', 'Z2MF-8BLC'];