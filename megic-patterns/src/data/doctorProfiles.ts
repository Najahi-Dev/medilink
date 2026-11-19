import type { DoctorProfileDetail } from '../types/medilink';

export const doctorProfiles: Record<string, DoctorProfileDetail> = {
  d1: {
    qualifications: ['MBBS (Colombo)', 'MD in Cardiology (PGIM)', 'MRCP (UK)', 'Fellowship in Echocardiography, Royal Brompton Hospital'],
    languages: ['English', 'Sinhala'],
    bio: 'Dr. Hart is a consultant cardiologist focused on preventive heart care, hypertension and heart-failure management. She runs MediLink’s same-day echo clinic and spends extra time explaining test results in plain language.',
    fees: { inPerson: '$120', online: '$90' },
    rating: 4.9,
    reviews: 312
  },
  d2: {
    qualifications: ['MBBS (Peradeniya)', 'MD in Family Medicine', 'Diploma in Diabetology'],
    languages: ['English', 'Sinhala', 'Tamil'],
    bio: 'Dr. Menon is a family physician with nearly two decades of experience caring for adults and children. He has a special interest in diabetes, thyroid conditions and long-term care plans.',
    fees: { inPerson: '$65', online: '$50' },
    rating: 4.8,
    reviews: 541
  },
  d3: {
    qualifications: ['MBBS (Colombo)', 'MD in Dermatology', 'Certificate in Dermoscopy (IDS)'],
    languages: ['English', 'Spanish', 'Sinhala'],
    bio: 'Dr. Alvarez treats acne, eczema, psoriasis and pigmentation, and performs full-body mole screening using digital dermoscopy.',
    fees: { inPerson: '$120' },
    rating: 4.9,
    reviews: 198
  },
  d4: {
    qualifications: ['MBBS (Kelaniya)', 'MD in Paediatrics', 'MRCPCH (UK)'],
    languages: ['English', 'Japanese', 'Sinhala'],
    bio: 'Dr. Watanabe has cared for children in Galle for over twenty years, from newborn checks to school-age asthma and allergy plans. Parents value his calm, unhurried consultations.',
    fees: { inPerson: '$90', online: '$70' },
    rating: 4.9,
    reviews: 427
  },
  d5: {
    qualifications: ['MBBS (Ibadan)', 'MS in Orthopaedic Surgery', 'Fellowship in Sports Medicine'],
    languages: ['English'],
    bio: 'Dr. Okafor specialises in knee, shoulder and sports injuries, and works closely with MediLink physiotherapists on non-surgical recovery plans.',
    fees: { inPerson: '$140' },
    rating: 4.7,
    reviews: 156
  }
};