"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { PageHeader } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

type Prescription = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
};

type Initial = {
  appointment: {
    _id: string;
    startsAt: string;
    status: string;
    patientId: { name: string; patientId: string | null } | null;
    serviceId: { name: string } | null;
  };
  consultation: {
    diagnosis: string | null;
    notes: string | null;
    prescriptions: Prescription[];
    followUpAt: string | null;
    status: "draft" | "submitted";
  } | null;
};

const emptyPrescription = (): Prescription => ({
  medicine: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
});

export function ConsultationForm({ appointmentId, initial }: { appointmentId: string; initial: Initial }) {
  const router = useRouter();
  const appointment = initial.appointment;
  const [diagnosis, setDiagnosis] = useState(initial.consultation?.diagnosis ?? "");
  const [notes, setNotes] = useState(initial.consultation?.notes ?? "");
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(
    initial.consultation?.prescriptions?.length ? initial.consultation.prescriptions : [emptyPrescription()],
  );
  const [followUpAt, setFollowUpAt] = useState(initial.consultation?.followUpAt?.slice(0, 10) ?? "");
  const [visibleToPatient, setVisibleToPatient] = useState(initial.consultation?.status !== "draft");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!["confirmed", "arrived", "in_progress", "completed"].includes(appointment.status)) {
    return (
      <div role="alert" className="rounded-xl border border-status-canc-border bg-status-canc-bg p-4 text-sm text-status-canc-fg">
        Consultation information can only be added to an active or completed appointment.
      </div>
    );
  }

  const updatePrescription = (index: number, patch: Partial<Prescription>) =>
    setPrescriptions((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));

  const save = async (status: "draft" | "submitted") => {
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/consultations", {
        method: "POST",
        json: {
          appointmentId,
          diagnosis: diagnosis.trim(),
          notes: notes.trim(),
          prescriptions: prescriptions.filter((row) => row.medicine.trim()),
          ...(followUpAt && { followUpAt: `${followUpAt}T00:00:00.000Z` }),
          status,
          visibleToPatient,
        },
      });
      toast.success(status === "submitted" ? "Consultation submitted" : "Draft saved", {
        description: status === "submitted" ? "The visit is marked completed." : "Only you can see it until it is submitted.",
      });
      router.push(`/doctor/appointments/${appointmentId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save the consultation. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const validate = () => {
    setSubmitted(true);
    return diagnosis.trim().length >= 5 && notes.trim().length >= 5;
  };

  return (
    <>
      <PageHeader
        title="Consultation information"
        description={`${appointment.patientId?.name ?? "Patient"} - ${appointment.serviceId?.name ?? "Consultation"}`}
      />

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (validate()) setSubmitted(false);
        }}
        className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]"
      >
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="consult-diagnosis">Findings and diagnosis</Label>
              <textarea
                id="consult-diagnosis"
                rows={5}
                maxLength={5000}
                value={diagnosis}
                onChange={(event) => setDiagnosis(event.currentTarget.value)}
                placeholder="Examination findings, vitals and working diagnosis"
                aria-invalid={submitted && diagnosis.trim().length < 5}
                aria-describedby={submitted && diagnosis.trim().length < 5 ? "consult-diagnosis-error" : undefined}
                className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {submitted && diagnosis.trim().length < 5 && <FieldError id="consult-diagnosis-error" message="Add findings or a diagnosis." />}
            </div>

            <div className="space-y-2">
              <Label htmlFor="consult-notes">Advice and notes</Label>
              <textarea
                id="consult-notes"
                rows={5}
                maxLength={10000}
                value={notes}
                onChange={(event) => setNotes(event.currentTarget.value)}
                placeholder="Lifestyle advice, warning signs and the care plan"
                aria-invalid={submitted && notes.trim().length < 5}
                aria-describedby={submitted && notes.trim().length < 5 ? "consult-notes-error" : undefined}
                className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              {submitted && notes.trim().length < 5 && <FieldError id="consult-notes-error" message="Add advice and notes for the record." />}
            </div>

            <fieldset className="border-t border-border pt-6">
              <legend className="mb-3 text-sm font-semibold">Prescriptions</legend>
              <div className="space-y-3">
                {prescriptions.map((row, index) => (
                  <div key={index} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor={`medicine-${index}`}>Medicine</Label>
                      <Input id={`medicine-${index}`} value={row.medicine} onChange={(event) => updatePrescription(index, { medicine: event.currentTarget.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`dosage-${index}`}>Dose</Label>
                      <Input id={`dosage-${index}`} value={row.dosage} onChange={(event) => updatePrescription(index, { dosage: event.currentTarget.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`frequency-${index}`}>Frequency</Label>
                      <Input id={`frequency-${index}`} value={row.frequency} onChange={(event) => updatePrescription(index, { frequency: event.currentTarget.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`duration-${index}`}>Duration</Label>
                      <Input id={`duration-${index}`} value={row.duration} onChange={(event) => updatePrescription(index, { duration: event.currentTarget.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`instructions-${index}`}>Instructions</Label>
                      <Input id={`instructions-${index}`} value={row.instructions} onChange={(event) => updatePrescription(index, { instructions: event.currentTarget.value })} />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="justify-self-end"
                      aria-label={`Remove prescription ${index + 1}`}
                      onClick={() => setPrescriptions((current) => current.length === 1 ? [emptyPrescription()] : current.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" onClick={() => setPrescriptions((current) => [...current, emptyPrescription()])}>
                  <Plus aria-hidden />
                  Add medicine
                </Button>
              </div>
            </fieldset>
          </div>
        </div>

        <aside className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="follow-up">Follow-up date <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <DateField id="follow-up" value={followUpAt} onValueChange={(value) => setFollowUpAt(value)} className="tabular" />
          </div>
          <label className="flex min-h-12 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 accent-primary"
              checked={visibleToPatient}
              onChange={(event) => setVisibleToPatient(event.currentTarget.checked)}
            />
            <span>
              <span className="block font-medium">Visible to patient</span>
              <span className="block text-sm text-muted-foreground">The submitted summary is shown in the patient app.</span>
            </span>
          </label>
          {error && <p role="alert" className="rounded-lg bg-status-canc-bg p-3 text-sm text-status-canc-fg">{error}</p>}

          <div className="flex flex-col gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => void save("draft")}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              Save draft
            </Button>
            <ConfirmDialog
              trigger={
                <Button type="button" disabled={pending}>
                  Submit consultation
                </Button>
              }
              title="Submit consultation information?"
              description={visibleToPatient
                ? "The patient can view the submitted summary. The visit will be marked completed."
                : "The record stays in the clinical record only. The visit will be marked completed."}
              confirmLabel="Submit"
              cancelLabel="Keep editing"
              onConfirm={() => {
                if (!validate()) throw new Error("Add findings and advice before submitting.");
                return save("submitted");
              }}
            />
          </div>
        </aside>
      </form>
    </>
  );
}
