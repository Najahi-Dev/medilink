import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { PatientDataProvider } from '../../contexts/PatientDataContext';

export function PatientDataScope({ children }: {children: React.ReactNode;}) {
  const { patient } = useAuth();
  return (
    <PatientDataProvider key={patient?.id ?? 'guest'} patient={patient}>
      {children}
    </PatientDataProvider>);

}