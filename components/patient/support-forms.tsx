"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, MessageSquareWarning, Send, Star, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { FieldError } from "@/components/forms/field-error";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { ClinicOption } from "./types";

// Support requests (PT-8): a new question, complaint or feedback (to a clinic or MediLink), a reply
// on an open request, and rating the answer once it's resolved.
// POST /support/tickets, /support/tickets/:id/reply, /support/tickets/:id/feedback.

const TEXTAREA = "w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";
const fail = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");

type Type = "inquiry" | "complaint" | "feedback";

export function NewRequestForm({ clinics }: { clinics: ClinicOption[] }) {
  const router = useRouter();
  const [type, setType] = useState<Type>("inquiry");
  const [clinicId, setClinicId] = useState(clinics.filter((c) => c.booked).length === 1 ? clinics.find((c) => c.booked)!.id : "");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = submitted
    ? { ...(subject.trim().length < 3 && { subject: "Give it a short title (at least 3 letters)." }), ...(description.trim().length < 3 && { description: "Tell us a little more." }) }
    : {};
  const sorted = [...clinics].sort((a, b) => Number(b.booked) - Number(a.booked) || a.name.localeCompare(b.name));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (subject.trim().length < 3) return document.getElementById("rq-subject")?.focus();
    if (description.trim().length < 3) return document.getElementById("rq-body")?.focus();
    setPending(true);
    setError(null);
    try {
      const r = await apiFetch<{ data: { _id: string; reference?: string } }>("/api/v1/support/tickets", {
        method: "POST",
        json: { type, subject: subject.trim(), description: description.trim(), ...(clinicId && { clinicId }) },
      });
      toast.success("Request sent", { description: r.data.reference ? `Reference ${r.data.reference}` : undefined });
      router.push(`/patient/support/${r.data._id}`);
      router.refresh();
    } catch (err) {
      setError(fail(err));
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ChoiceCards
        legend="What is it?"
        name="rq-type"
        columns={3}
        value={type}
        onChange={setType}
        options={[
          { value: "inquiry" as const, label: "Question", icon: CircleHelp },
          { value: "complaint" as const, label: "Complaint", icon: MessageSquareWarning },
          { value: "feedback" as const, label: "Feedback", icon: ThumbsUp },
        ]}
      />
      <SearchableSelect
        id="rq-clinic"
        label="About which clinic? (optional)"
        options={sorted.map((c) => ({ value: c.id, label: `${c.name}${c.city ? `, ${c.city}` : ""}${c.booked ? " (you've booked here)" : ""}` }))}
        value={clinicId}
        onChange={setClinicId}
        allLabel="MediLink in general"
        searchPlaceholder="Search clinics…"
        emptyText="No clinic matches"
      />
      <div className="space-y-2">
        <Label htmlFor="rq-subject">Title</Label>
        <Input id="rq-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.currentTarget.value)} placeholder="e.g. Parking at the clinic" aria-invalid={errors.subject ? true : undefined} aria-describedby={errors.subject ? "rq-subject-error" : undefined} />
        <FieldError id="rq-subject-error" message={errors.subject} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="rq-body">Details</Label>
        <textarea id="rq-body" rows={5} maxLength={5000} value={description} onChange={(e) => setDescription(e.currentTarget.value)} aria-invalid={errors.description ? true : undefined} aria-describedby={errors.description ? "rq-body-error" : "rq-body-hint"} className={TEXTAREA} />
        <p id="rq-body-hint" className="text-sm text-muted-foreground">
          Please don&apos;t share medical emergencies here. Call 1990 or go to the nearest hospital.
        </p>
        <FieldError id="rq-body-error" message={errors.description} />
      </div>
      <FormMessage id="rq-message" error={error} />
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
        Send request
      </Button>
    </form>
  );
}

export function RequestReply({ id, onUpdated }: { id: string; onUpdated?: () => void }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!body.trim()) return document.getElementById("rp-body")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/support/tickets/${id}/reply`, { method: "POST", json: { body: body.trim() } });
      setBody("");
      setSubmitted(false);
      toast.success("Reply sent");
      if (onUpdated) onUpdated();
      else router.refresh();
    } catch (err) {
      setError(fail(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Label htmlFor="rp-body">Add a reply</Label>
      <textarea id="rp-body" rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.currentTarget.value)} aria-invalid={submitted && !body.trim() ? true : undefined} aria-describedby={submitted && !body.trim() ? "rp-body-error" : undefined} className={TEXTAREA} />
      <FieldError id="rp-body-error" message={submitted && !body.trim() ? "Write your reply first." : null} />
      <FormMessage id="rp-message" error={error} />
      <Button type="submit" disabled={pending}>
        {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
        Send reply
      </Button>
    </form>
  );
}

export function RateAnswer({ id, onUpdated }: { id: string; onUpdated?: () => void }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!rating) return document.getElementById("ra-1")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/support/tickets/${id}/feedback`, { method: "POST", json: { rating, ...(comment.trim() && { comment: comment.trim() }) } });
      toast.success("Thanks for your feedback");
      if (onUpdated) onUpdated();
      else router.refresh();
    } catch (err) {
      setError(fail(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">How well did we help?</legend>
        <div className="flex flex-wrap gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex size-12 cursor-pointer items-center justify-center rounded-lg hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
              <input id={`ra-${n}`} type="radio" name="ra" className="sr-only" checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} out of 5`} />
              <Star className={cn("size-7", n <= rating ? "fill-brand text-brand" : "text-border-strong")} aria-hidden />
            </label>
          ))}
        </div>
        <FieldError id="ra-error" message={submitted && !rating ? "Choose from 1 to 5 stars." : null} />
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="ra-comment">
          Comments <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea id="ra-comment" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.currentTarget.value)} className={TEXTAREA} />
      </div>
      <FormMessage id="ra-message" error={error} />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader size="sm" label="Sending" className="text-current" />}
        Send rating
      </Button>
    </form>
  );
}
