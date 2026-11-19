import React from 'react';
import { format, parseISO } from 'date-fns';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { BookingDetailsStep } from '../../components/patient/booking/BookingDetailsStep';
import { BookingPaymentStep } from '../../components/patient/booking/BookingPaymentStep';
import { BookingReviewStep } from '../../components/patient/booking/BookingReviewStep';
import { BookingSlotStep } from '../../components/patient/booking/BookingSlotStep';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { Stepper } from '../../components/ui/Stepper';
import { useBookingFlow } from '../../hooks/useBookingFlow';

const steps = [
{ label: 'Slot', description: 'Doctor, date & time' },
{ label: 'Details', description: 'Type & reason' },
{ label: 'Review', description: 'Summary & policy' },
{ label: 'Payment', description: 'Optional' }];


const stepTitles = ['Choose a time', 'Visit details', 'Review your booking', 'Payment'];

export function BookAppointmentFlow() {
  const flow = useBookingFlow();
  const { step, doctor } = flow;

  const continueLabel =
  step === 0 ? 'Continue' : step === 1 ? 'Review booking' : step === 2 ? flow.payMethod === 'online' ? 'Continue to payment' : 'Confirm booking' : `Pay ${flow.fee} & confirm`;

  return (
    <PageContainer>
      <PageHeader title="Book an appointment" backTo="/app" backLabel="Home" />
      <div className="mb-6">
        <Stepper steps={steps} current={step} ariaLabel="Booking progress" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6" aria-labelledby="step-title">
          <h2 id="step-title" className="mb-5 text-lg font-semibold text-ink-900">
            {stepTitles[step]}
          </h2>
          {step === 0 && <BookingSlotStep flow={flow} />}
          {step === 1 && <BookingDetailsStep flow={flow} />}
          {step === 2 && <BookingReviewStep flow={flow} />}
          {step === 3 && <BookingPaymentStep flow={flow} />}

          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-white px-4 py-3 md:static md:mt-8 md:border-t md:px-0 md:pb-0 md:pt-5">
            {step > 0 ?
            <Button variant="outline" onClick={flow.back} leftIcon={<ArrowLeftIcon />} disabled={flow.submitting}>
                Back
              </Button> :

            <div className="min-w-0 flex-1 text-sm md:hidden">
                <p className="truncate font-semibold text-ink-900">{flow.time ? `${format(parseISO(flow.date), 'EEE d MMM')} · ${flow.time}` : 'No time selected'}</p>
                <p className="truncate text-ink-500">{doctor.name}</p>
              </div>
            }
            <Button className="ml-auto" onClick={flow.next} loading={flow.submitting} rightIcon={step < 2 ? <ArrowRightIcon /> : undefined}>
              {flow.submitting ? 'Confirming…' : continueLabel}
            </Button>
          </div>
        </section>

        <aside className="hidden rounded-card border border-line bg-white p-5 shadow-card lg:sticky lg:top-24 lg:block" aria-label="Booking summary">
          <div className="flex items-center gap-3">
            <img src={doctor.photo} alt="" className="h-14 w-14 rounded-full object-cover object-top" />
            <div>
              <p className="font-semibold text-ink-900">{doctor.name}</p>
              <p className="text-sm text-ink-600">{doctor.specialization}</p>
            </div>
          </div>
          <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
            {[
            ['Date', format(parseISO(flow.date), 'EEE, d MMM yyyy')],
            ['Time', flow.time ?? 'Not selected'],
            ['Type', flow.consultType === 'online' ? 'Online' : 'In-person'],
            ['Where', flow.consultType === 'online' ? 'Video call' : doctor.branch],
            ['Fee', flow.fee]].
            map(([k, v]) =>
            <div key={k} className="flex justify-between gap-4">
                <dt className="text-ink-500">{k}</dt>
                <dd className={v === 'Not selected' ? 'text-ink-500' : 'text-right font-medium text-ink-900'}>{v}</dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </PageContainer>);

}