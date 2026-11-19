import React from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { BookingIntentBanner } from '../../components/auth/BookingIntentBanner';
import { OtpVerifier } from '../../components/auth/OtpVerifier';
import { useAuth } from '../../contexts/AuthContext';
import { notify } from '../../utils/notify';
import { firstName, formatPatientId } from '../../utils/validation';

export function OtpVerification() {
  const { findById, signIn, intent, isFirstLogin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const patientId = (location.state as {patientId?: string;} | null)?.patientId;
  const patient = patientId ? findById(patientId) : null;

  if (!patient) return <Navigate to="/login" replace />;

  return (
    <AuthLayout
      audience="patient"
      title="Verify it's you"
      description={
      <>
          Signing in with Patient ID <span className="font-semibold tabular-nums text-ink-900">{formatPatientId(patient.id)}</span>.{' '}
          <Link to="/login" className="font-semibold text-primary-700 hover:underline">
            Not you?
          </Link>
        </>
      }>
      
      <BookingIntentBanner />
      <OtpVerifier
        email={patient.email}
        mobile={patient.mobile}
        submitLabel="Verify and log in"
        onVerified={() => {
          signIn(patient);
          notify({ tone: 'success', title: `Welcome back, ${firstName(patient.name)}`, description: intent ? 'Taking you back to your booking.' : 'You are now signed in.' });
          navigate(isFirstLogin(patient.id) ? '/app/complete-profile' : intent ? '/app/book' : '/app', { replace: true });
        }} />
      
    </AuthLayout>);

}