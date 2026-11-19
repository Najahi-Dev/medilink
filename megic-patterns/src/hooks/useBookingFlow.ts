import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { doctorProfiles } from '../data/doctorProfiles';
import { publicDoctors } from '../data/publicDoctors';
import { useAuth } from '../contexts/AuthContext';
import { usePatientData } from '../contexts/PatientDataContext';
import type { ConsultType, PatientAppointment, TimeSlot } from '../types/medilink';
import { getSlotsForDate } from '../utils/schedule';
import { wait } from '../utils/wait';

export type PayMethod = 'clinic' | 'online';
export interface CardDetails {
  name: string;
  number: string;
  expiry: string;
  cvc: string;
}

export function useBookingFlow() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { intent, setIntent } = useAuth();
  const { profile, addAppointment } = usePatientData();

  const spec = params.get('specialization') ?? intent?.specialization;
  const initialDoctor =
  publicDoctors.find((d) => d.id === (params.get('doctor') ?? intent?.doctorId)) ??
  publicDoctors.find((d) => (!spec || d.specialization === spec) && (!intent?.branchId || d.branchId === intent.branchId)) ??
  publicDoctors.find((d) => d.branchId === profile.preferredClinic) ??
  publicDoctors[0];

  const presetTime = params.get('time') ?? intent?.time ?? null;
  const presetDate = params.get('date') ?? intent?.date ?? initialDoctor.nextSlots[0].date;
  const keptFromLogin = Boolean(intent?.time && !params.get('time'));

  const [step, setStep] = useState(params.get('time') ? 1 : 0);
  const [doctorId, setDoctorIdState] = useState(initialDoctor.id);
  const [date, setDate] = useState(presetDate);
  const [time, setTime] = useState<string | null>(presetTime);
  const requested = (params.get('type') ?? intent?.consultType ?? profile.consultType) as ConsultType;
  const [consultType, setConsultType] = useState<ConsultType>(initialDoctor.consultTypes.includes(requested) ? requested : 'in-person');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [payMethod, setPayMethod] = useState<PayMethod>('clinic');
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [card, setCard] = useState<CardDetails>({ name: profile.name, number: '', expiry: '', cvc: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paymentError, setPaymentError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const doctor = publicDoctors.find((d) => d.id === doctorId) ?? publicDoctors[0];
  const detail = doctorProfiles[doctorId];
  const fee = consultType === 'online' ? detail.fees.online ?? detail.fees.inPerson : detail.fees.inPerson;

  const groups = useMemo(
    () =>
    getSlotsForDate(parseISO(date)).map((g) => ({
      ...g,
      slots: g.slots.map((s): TimeSlot => s.time === presetTime && date === presetDate && doctorId === initialDoctor.id ? { ...s, state: 'available' } : s)
    })),
    [date, doctorId, presetTime, presetDate, initialDoctor.id]
  );

  const setDoctorId = (id: string) => {
    setDoctorIdState(id);
    setTime(null);
    const d = publicDoctors.find((x) => x.id === id);
    if (d && !d.consultTypes.includes(consultType)) setConsultType('in-person');
  };

  const confirm = async () => {
    setSubmitting(true);
    setPaymentError('');
    await wait(1100);
    if (payMethod === 'online' && card.number.replace(/\s/g, '').endsWith('0002')) {
      setSubmitting(false);
      setPaymentError('Your card was declined. Try another card or choose to pay at the clinic.');
      return;
    }
    const id = `APT-${24150 + Math.floor(Math.random() * 800)}`;
    const stamp = format(new Date(), 'd MMM yyyy, HH:mm');
    const appointment: PatientAppointment = {
      id,
      doctorId,
      doctor: doctor.name,
      specialty: doctor.specialization,
      service: reason === 'Follow-up visit' ? 'Follow-up consultation' : `${doctor.specialization} consultation`,
      branchId: doctor.branchId,
      branch: doctor.branch,
      date,
      time: time ?? '',
      status: payMethod === 'online' ? 'confirmed' : 'pending',
      consultType,
      reason,
      notes: notes || undefined,
      attachments: files.map((f) => f.name),
      fee,
      bookedAt: stamp,
      confirmedAt: payMethod === 'online' ? stamp : undefined
    };
    addAppointment(appointment);
    setIntent(null);
    navigate(`/app/book/confirmed/${id}`, { replace: true });
  };

  const validateCard = () => {
    const e: Record<string, string> = {};
    if (card.name.trim().length < 3) e.cardName = 'Enter the name on the card.';
    if (card.number.replace(/\s/g, '').length !== 16) e.cardNumber = 'Card number has 16 digits.';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry)) e.cardExpiry = 'Use MM/YY.';
    if (!/^\d{3,4}$/.test(card.cvc)) e.cardCvc = '3 or 4 digits.';
    return e;
  };

  const next = () => {
    const e: Record<string, string> = {};
    if (step === 0 && !time) e.time = 'Choose a time to continue.';
    if (step === 1 && !reason) e.reason = 'Tell us the reason for your visit.';
    if (step === 2 && !policyAccepted) e.policy = 'Please accept the cancellation policy to continue.';
    if (step === 3) Object.assign(e, validateCard());
    setErrors(e);
    if (Object.keys(e).length) return;
    if (step === 2 && payMethod === 'clinic') return confirm();
    if (step === 3) return confirm();
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const back = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  };

  return {
    step,
    setStep,
    doctor,
    detail,
    doctorId,
    setDoctorId,
    date,
    setDate: (d: string) => {
      setDate(d);
      setTime(null);
    },
    time,
    setTime: (t: string) => {
      setTime(t);
      setErrors((e) => ({ ...e, time: '' }));
    },
    groups,
    consultType,
    setConsultType,
    reason,
    setReason: (r: string) => {
      setReason(r);
      setErrors((e) => ({ ...e, reason: '' }));
    },
    notes,
    setNotes,
    files,
    setFiles,
    payMethod,
    setPayMethod,
    policyAccepted,
    setPolicyAccepted: (v: boolean) => {
      setPolicyAccepted(v);
      setErrors((e) => ({ ...e, policy: '' }));
    },
    card,
    setCard,
    fee,
    errors,
    paymentError,
    submitting,
    keptFromLogin,
    next,
    back
  };
}

export type BookingFlow = ReturnType<typeof useBookingFlow>;