import {
  ActivityIcon,
  AppleIcon,
  BabyIcon,
  BoneIcon,
  BrainIcon,
  FlaskConicalIcon,
  HeartHandshakeIcon,
  HeartPulseIcon,
  PersonStandingIcon,
  ScanFaceIcon,
  ScanIcon,
  StethoscopeIcon,
  UsersIcon } from
'lucide-react';
import type { ServiceCategory, ServiceItem } from '../types/medilink';

export const serviceCategories: ServiceCategory[] = ['General care', 'Specialist', 'Diagnostics', 'Therapy & wellness'];

export const servicesCatalog: ServiceItem[] = [
{ id: 'general', name: 'General consultation', description: 'Same-week visits for fevers, infections, minor injuries and everyday health concerns.', category: 'General care', specialization: 'General Practice', clinics: 3, price: 'From $65', icon: StethoscopeIcon },
{ id: 'family', name: 'Family medicine', description: 'Ongoing care for the whole family with one doctor who knows your history.', category: 'General care', specialization: 'General Practice', clinics: 3, price: 'From $65', icon: UsersIcon },
{ id: 'child', name: 'Child wellness & vaccinations', description: 'Growth checks, developmental reviews and the national immunisation schedule.', category: 'General care', specialization: 'Pediatrics', clinics: 2, price: 'From $90', icon: BabyIcon },
{ id: 'cardiac', name: 'Cardiac check-up', description: 'Heart health assessment with blood pressure review, ECG and a cardiologist consult.', category: 'Specialist', specialization: 'Cardiology', clinics: 2, price: 'From $180', icon: HeartPulseIcon },
{ id: 'skin', name: 'Skin & dermatology', description: 'Mole screening, acne, eczema and skin allergy treatment by a dermatologist.', category: 'Specialist', specialization: 'Dermatology', clinics: 2, price: 'From $120', icon: ScanFaceIcon },
{ id: 'ortho', name: 'Orthopedic consultation', description: 'Joint, back and sports injury assessment with a personalised treatment plan.', category: 'Specialist', specialization: 'Orthopedics', clinics: 2, price: 'From $140', icon: BoneIcon },
{ id: 'women', name: "Women's health", description: 'Pap smears, pregnancy planning, menopause and hormonal health consultations.', category: 'Specialist', specialization: 'Gynecology', clinics: 3, price: 'From $110', icon: HeartHandshakeIcon },
{ id: 'lab', name: 'Blood tests & lab panels', description: 'Full blood count, lipid, thyroid and diabetes panels with results in the app.', category: 'Diagnostics', specialization: 'General Practice', clinics: 3, price: 'From $45', icon: FlaskConicalIcon },
{ id: 'ecg', name: 'ECG & echocardiogram', description: 'Resting ECG and heart ultrasound, reviewed by a cardiologist the same day.', category: 'Diagnostics', specialization: 'Cardiology', clinics: 1, price: 'From $95', icon: ActivityIcon },
{ id: 'xray', name: 'X-ray & imaging', description: 'Digital X-ray for chest, limbs and spine with a radiologist report within 24 hours.', category: 'Diagnostics', specialization: 'Orthopedics', clinics: 1, price: 'From $70', icon: ScanIcon },
{ id: 'physio', name: 'Physiotherapy', description: 'Rehabilitation after injury or surgery, posture correction and pain management.', category: 'Therapy & wellness', specialization: 'Orthopedics', clinics: 2, price: 'From $110', icon: PersonStandingIcon },
{ id: 'mental', name: 'Mental health counselling', description: 'Confidential sessions for stress, anxiety and low mood, in clinic or online.', category: 'Therapy & wellness', specialization: 'Psychiatry', clinics: 2, price: 'From $100', icon: BrainIcon },
{ id: 'nutrition', name: 'Nutrition & diet planning', description: 'Meal plans for weight, diabetes and heart health from a registered dietitian.', category: 'Therapy & wellness', specialization: 'General Practice', clinics: 1, price: 'From $60', icon: AppleIcon }];


export const specializationOptions = [
{ value: '', label: 'Any specialization' },
{ value: 'General Practice', label: 'General Practice' },
{ value: 'Cardiology', label: 'Cardiology' },
{ value: 'Dermatology', label: 'Dermatology' },
{ value: 'Pediatrics', label: 'Pediatrics' },
{ value: 'Orthopedics', label: 'Orthopedics' },
{ value: 'Gynecology', label: 'Gynecology' },
{ value: 'Psychiatry', label: 'Psychiatry' }];


export const howItWorksSteps = [
{ title: 'Find a doctor', body: 'Search by specialization, clinic or date. Browsing doctors and services needs no account.' },
{ title: 'Pick a slot', body: 'Choose an open time, then sign in with your Patient ID and a one-time code to hold it.' },
{ title: 'Get confirmation', body: 'Receive instant confirmation, plus reminders by SMS and email the day before.' }];