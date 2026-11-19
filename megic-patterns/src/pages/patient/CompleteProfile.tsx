import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { ProfileForm } from '../../components/patient/ProfileForm';
import { useAuth } from '../../contexts/AuthContext';
import { notify } from '../../utils/notify';
import { firstName } from '../../utils/validation';

export function CompleteProfile() {
  const [params] = useSearchParams();
  const { patient, intent, completeFirstLogin } = useAuth();
  const navigate = useNavigate();
  const editing = params.get('mode') === 'edit';

  const leave = () => {
    if (patient) completeFirstLogin(patient.id);
    if (editing) navigate('/app/profile');else
    navigate(intent ? '/app/book' : '/app', { replace: true });
  };

  return (
    <PageContainer width="narrow">
      <PageHeader
        title={editing ? 'Edit profile' : `Welcome, ${patient ? firstName(patient.name) : ''}. Let’s finish your profile.`}
        subtitle={editing ? 'Changes apply to future bookings and reminders.' : 'Takes about a minute. Fields marked * are required, and you can finish the rest later.'}
        backTo={editing ? '/app/profile' : undefined}
        backLabel="Profile" />
      
      <ProfileForm
        mode={editing ? 'edit' : 'onboarding'}
        onCancel={leave}
        onSaved={() => {
          notify({ tone: 'success', title: 'Profile saved', description: 'Your details and preferences are up to date.' });
          leave();
        }} />
      
    </PageContainer>);

}