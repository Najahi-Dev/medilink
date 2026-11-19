"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { ClinicOption } from "./types";

// Start a chat with a clinic (PT-7): only clinics where I have booked (the front desk answers).
// POST /patient/conversations, then open it.

const TEXTAREA = "w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";

export function NewMessage({ clinics, initialClinic, appointmentId, onCancel }: { clinics: ClinicOption[]; initialClinic: string | null; appointmentId: string | null; onCancel?: () => void }) {
  const router = useRouter();
  const booked = clinics.filter((c) => c.booked);
  const [clinicId, setClinicId] = useState(initialClinic && booked.some((c) => c.id === initialClinic) ? initialClinic : booked.length === 1 ? booked[0].id : "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booked.length) {
    return <p className="text-sm text-muted-foreground">You can message a clinic once you&apos;ve booked there. For other questions, send a support request.</p>;
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!clinicId) return document.getElementById("nm-clinic")?.focus();
    if (!body.trim()) return document.getElementById("nm-body")?.focus();
    setPending(true);
    setError(null);
    try {
      const r = await apiFetch<{ data: { id: string } }>("/api/v1/patient/conversations", {
        method: "POST",
        json: { clinicId, body: body.trim(), ...(subject.trim() && { subject: subject.trim() }), ...(appointmentId && { appointmentId }) },
      });
      router.push(`/patient/messages?c=${r.data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't send your message. Try again.");
      setPending(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="space-y-4">
      <SearchableSelect
        id="nm-clinic"
        label="Clinic"
        options={booked.map((c) => ({ value: c.id, label: c.city ? `${c.name}, ${c.city}` : c.name }))}
        value={clinicId}
        onChange={setClinicId}
        placeholder="Choose a clinic"
        searchPlaceholder="Search clinics…"
        emptyText="No clinic matches"
        invalid={submitted && !clinicId}
        errorId="nm-clinic-error"
      />
      <FieldError id="nm-clinic-error" message={submitted && !clinicId ? "Choose the clinic to message." : null} />
      <div className="space-y-2">
        <Label htmlFor="nm-subject">
          Subject <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input id="nm-subject" value={subject} maxLength={120} onChange={(e) => setSubject(e.currentTarget.value)} placeholder="e.g. Question about my visit" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="nm-body">Message</Label>
        <textarea id="nm-body" rows={4} maxLength={5000} value={body} onChange={(e) => setBody(e.currentTarget.value)} aria-invalid={submitted && !body.trim() ? true : undefined} aria-describedby={submitted && !body.trim() ? "nm-body-error" : "nm-body-hint"} className={TEXTAREA} />
        <p id="nm-body-hint" className="text-sm text-muted-foreground">
          The clinic&apos;s front desk usually replies during opening hours. Emergency? Call 1990.
        </p>
        <FieldError id="nm-body-error" message={submitted && !body.trim() ? "Write your message." : null} />
      </div>
      <FormMessage id="nm-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
          Send message
        </Button>
      </div>
    </form>
  );
}
