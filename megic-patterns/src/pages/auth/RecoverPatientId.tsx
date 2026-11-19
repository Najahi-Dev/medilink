import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRightIcon, Building2Icon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { DemoHint } from '../../components/auth/DemoHint';
import { OtpVerifier } from '../../components/auth/OtpVerifier';
import { PatientIdCard } from '../../components/auth/PatientIdCard';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Stepper } from '../../components/ui/Stepper';
import { useAuth } from '../../contexts/AuthContext';
import type { PatientRecord } from '../../types/medilink';
import { isValidNic } from '../../utils/validation';
import { wait } from '../../utils/wait';

const steps = [{ label: 'Your details' }, { label: 'Verify' }, { label: 'Your ID' }];
const titles = ['Recover your Patient ID', 'Verify it’s you', 'Here’s your Patient ID'];
const descriptions = [
'Enter the NIC and date of birth you registered with.',
'We found your account. Choose where to send a one-time code.',
'Copy it or keep this page open while you sign in.'];


export function RecoverPatientId() {
  const { findByNicDob } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [nic, setNic] = useState('');
  const [dob, setDob] = useState('');
  const [errors, setErrors] = useState<{nic?: string;dob?: string;}>({});
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [match, setMatch] = useState<PatientRecord | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!nic.trim()) found.nic = 'Enter your NIC number.';else
    if (!isValidNic(nic)) found.nic = 'Use 12 digits, or 9 digits followed by V or X.';
    if (!dob) found.dob = 'Enter your date of birth.';
    setErrors(found);
    setNotFound(false);
    if (Object.keys(found).length) return;
    setLoading(true);
    await wait(700);
    setLoading(false);
    const patient = findByNicDob(nic, dob);
    if (!patient) {
      setNotFound(true);
      return;
    }
    setMatch(patient);
    setStep(1);
  };

  const receptionNote =
  <Alert tone="info" icon={Building2Icon} title="Lost access to both your email and mobile?" className="mt-6">
      Visit clinic reception with your NIC. Staff will verify you in person and update your contact details.
    </Alert>;


  return (
    <AuthLayout
      audience="patient"
      title={titles[step]}
      description={descriptions[step]}
      below={
      <Link to="/login" className="font-semibold text-primary-700 hover:underline">
          Back to sign in
        </Link>
      }>
      
      <div className="mb-6">
        <Stepper steps={steps} current={step} />
      </div>

      {step === 0 &&
      <form onSubmit={submit} noValidate className="space-y-5">
          {notFound &&
        <Alert tone="error" title="No account matches those details">
              Check your NIC and date of birth, or{' '}
              <Link to="/register" className="font-semibold text-primary-700 hover:underline">
                register as a new patient
              </Link>
              .
            </Alert>
        }
          <Input
          label="NIC number"
          required
          value={nic}
          onChange={(e) => {
            setNic(e.target.value);
            setErrors((x) => ({ ...x, nic: undefined }));
          }}
          error={errors.nic}
          placeholder="199254301234" />
        
          <Input
          label="Date of birth"
          type="date"
          required
          max="2026-11-09"
          value={dob}
          onChange={(e) => {
            setDob(e.target.value);
            setErrors((x) => ({ ...x, dob: undefined }));
          }}
          error={errors.dob} />
        
          <Button type="submit" size="lg" fullWidth loading={loading} rightIcon={<ArrowRightIcon />}>
            Continue
          </Button>
          <DemoHint>NIC 199254301234 with date of birth 12 Feb 1992.</DemoHint>
        </form>
      }

      {step === 1 && match && <OtpVerifier email={match.email} mobile={match.mobile} submitLabel="Verify and show my ID" onVerified={() => setStep(2)} />}

      {step === 2 && match &&
      <div className="space-y-6">
          <PatientIdCard id={match.id} />
          <Button size="lg" fullWidth rightIcon={<ArrowRightIcon />} onClick={() => navigate('/login', { state: { patientId: match.id } })}>
            Continue to login
          </Button>
        </div>
      }

      {step < 2 && receptionNote}
    </AuthLayout>);

}