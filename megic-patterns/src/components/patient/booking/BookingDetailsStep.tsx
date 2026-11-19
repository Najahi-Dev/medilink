import React from 'react';
import { visitReasons } from '../../../data/patientPortal';
import type { BookingFlow } from '../../../hooks/useBookingFlow';
import { ConsultTypeToggle } from '../../booking/ConsultTypeToggle';
import { FileAttachment } from '../../ui/FileAttachment';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';

export function BookingDetailsStep({ flow }: {flow: BookingFlow;}) {
  const onlineUnavailable = !flow.doctor.consultTypes.includes('online');
  return (
    <div className="space-y-5">
      <div>
        <ConsultTypeToggle value={flow.consultType} onChange={flow.setConsultType} available={flow.doctor.consultTypes} />
        <p className="mt-1.5 text-xs text-ink-500">
          {onlineUnavailable ?
          `${flow.doctor.name} sees patients in person only.` :
          flow.consultType === 'online' ?
          'You’ll get a secure video link by SMS 15 minutes before.' :
          `At ${flow.doctor.branch}. Please arrive 10 minutes early.`}
        </p>
      </div>
      <div>
        <Select label="Reason for visit *" options={visitReasons} value={flow.reason} onChange={flow.setReason} placeholder="Select a reason" />
        {flow.errors.reason && <p className="mt-1.5 text-xs font-medium text-danger-700">{flow.errors.reason}</p>}
      </div>
      <Textarea
        label="Notes for the doctor (optional)"
        value={flow.notes}
        onChange={(e) => flow.setNotes(e.target.value)}
        maxLength={500}
        placeholder="Symptoms, how long you’ve had them, current medication…" />
      
      <FileAttachment label="Attachments (optional)" files={flow.files} onChange={flow.setFiles} hint="Previous reports or test results. PDF, JPG or PNG, up to 10 MB." />
    </div>);

}