"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { doctor, getBookingDays, type VisitType } from "@/lib/clinic-data";
import { useNow } from "@/lib/use-now";
import { BookingSuccess } from "./booking-success";
import { BookingSummary, type SummaryAction } from "./booking-summary";
import { DoctorHeader } from "./doctor-header";
import { EMPTY_PATIENT, StepDetails, type PatientDetails } from "./step-details";
import { StepReview } from "./step-review";
import { StepTime } from "./step-time";
import { Stepper } from "./stepper";

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: "Choose a time",
  2: "Patient details",
  3: "Review & confirm",
};

const makeReference = () =>
  `APT-${Math.floor(1000 + Math.random() * 9000)}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`;

export function BookingFlow() {
  const now = useNow();
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState(1);
  const [visitType, setVisitType] = useState<VisitType>("clinic");
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [patient, setPatient] = useState<PatientDetails>(EMPTY_PATIENT);
  const [reference, setReference] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasNavigated = useRef(false);

  const days = useMemo(() => (now === null ? null : getBookingDays(now)), [now]);
  const selectedDay =
    days?.find((d) => d.key === dayKey) ?? days?.find((d) => d.slots.some((s) => s.available)) ?? days?.[0] ?? null;

  // After each step change, move focus to the new heading (for screen readers) and
  // back to the top (on phones the previous step may have been scrolled far down).
  useEffect(() => {
    if (!hasNavigated.current) return;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [step, reference]);

  function goTo(next: Step) {
    hasNavigated.current = true;
    setDirection(next > step ? 1 : -1);
    setStep(next);
  }

  function reset() {
    hasNavigated.current = true;
    setReference(null);
    setSlot(null);
    setDayKey(null);
    setPatient(EMPTY_PATIENT);
    setDirection(-1);
    setStep(1);
  }

  const actions: Record<Step, SummaryAction> = {
    1: { label: "Continue", disabled: slot === null, onClick: () => goTo(2) },
    2: { label: "Review booking", form: "patient-details" },
    3: {
      label: "Confirm appointment",
      cta: true,
      onClick: () => {
        hasNavigated.current = true;
        setReference(makeReference());
      },
    },
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-16",
          // Clear the fixed bottom action bar shown below lg
          reference ? "pb-12" : "pb-44 sm:pb-36",
        )}
      >
        {reference && selectedDay && slot !== null ? (
          <BookingSuccess
            reference={reference}
            doctor={doctor}
            visitType={visitType}
            date={selectedDay.date}
            slot={slot}
            phone={patient.phone}
            headingRef={headingRef}
            onBookAnother={reset}
          />
        ) : (
          <>
            <DoctorHeader doctor={doctor} />
            <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
              <section aria-labelledby="step-heading" className="min-w-0">
                <Stepper step={step} />
                <div className="mt-5 flex min-h-12 items-center gap-1">
                  {step > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-ml-3"
                      aria-label="Back to previous step"
                      onClick={() => goTo((step - 1) as Step)}
                    >
                      <ChevronLeft className="size-5" />
                    </Button>
                  )}
                  <h1
                    id="step-heading"
                    ref={headingRef}
                    tabIndex={-1}
                    className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]"
                  >
                    {STEP_TITLES[step]}
                  </h1>
                </div>

                <AnimatePresence mode="wait" initial={false} custom={direction}>
                  <motion.div
                    key={step}
                    custom={direction}
                    variants={{
                      enter: (dir: number) => ({ opacity: 0, x: dir * 16 }),
                      center: { opacity: 1, x: 0 },
                      exit: (dir: number) => ({ opacity: 0, x: dir * -16 }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="mt-6"
                  >
                    {step === 1 && (
                      <StepTime
                        doctor={doctor}
                        visitType={visitType}
                        onVisitType={setVisitType}
                        days={days}
                        selectedDay={selectedDay}
                        onSelectDay={(key) => {
                          setDayKey(key);
                          setSlot(null);
                        }}
                        slot={slot}
                        onSelectSlot={setSlot}
                      />
                    )}
                    {step === 2 && <StepDetails value={patient} onChange={setPatient} onValid={() => goTo(3)} />}
                    {step === 3 && selectedDay && slot !== null && (
                      <StepReview
                        doctor={doctor}
                        visitType={visitType}
                        date={selectedDay.date}
                        slot={slot}
                        patient={patient}
                        onEdit={goTo}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </section>

              <BookingSummary
                doctor={doctor}
                visitType={visitType}
                date={selectedDay?.date ?? null}
                slot={slot}
                action={actions[step]}
              />
            </div>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
