import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PhoneIcon } from 'lucide-react';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { SupportRequestForm } from '../../components/patient/support/SupportRequestForm';
import { SupportRequestList } from '../../components/patient/support/SupportRequestList';
import { Tabs } from '../../components/ui/Tabs';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { SupportType } from '../../types/medilink';

export function SupportPage() {
  const [params] = useSearchParams();
  const { supportRequests } = usePatientData();
  const prefillType = params.get('type') as SupportType | null;
  const [tab, setTab] = useState('new');
  const [formKey, setFormKey] = useState(0);

  return (
    <PageContainer width="medium">
      <PageHeader
        title="Support"
        subtitle={
        <>
            Replies within one working day. Urgent?{' '}
            <a href="tel:+94112457800" className="inline-flex items-center gap-1 font-semibold text-primary-700 hover:underline">
              <PhoneIcon className="h-3.5 w-3.5" aria-hidden />
              Call +94 11 245 7800
            </a>
          </>
        }
        backTo="/app"
        backLabel="Home" />
      
      <Tabs
        ariaLabel="Support"
        value={tab}
        onChange={setTab}
        tabs={[
        { id: 'new', label: 'New request' },
        { id: 'mine', label: 'My requests', count: supportRequests.length }]
        } />
      
      <div className="mt-5">
        {tab === 'new' ?
        <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6" aria-label="New support request">
            <SupportRequestForm
            key={formKey}
            initialType={prefillType ?? undefined}
            initialAppointment={params.get('appointment') ?? undefined}
            onSubmitted={() => {
              setFormKey((k) => k + 1);
              setTab('mine');
            }} />
          
          </section> :

        <SupportRequestList requests={supportRequests} onNew={() => setTab('new')} />
        }
      </div>
    </PageContainer>);

}