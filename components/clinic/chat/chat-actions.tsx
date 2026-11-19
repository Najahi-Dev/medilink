"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

// Start a chat with clinic staff, or send an announcement to everyone at the clinic (C12).
// POST /conversations (+ first message) and POST /conversations/announcements.

type Staff = { id: string; name: string; role: string };
const ROLE: Record<string, string> = { clinic_admin: "Clinic admin", doctor: "Doctor", receptionist: "Reception" };
const textarea = "w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";

export function NewChatButton({ staff, base = "/admin" }: { staff: Staff[]; base?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const errors = submitted ? { ...(!people.length && { people: "Choose at least one person." }), ...(!body.trim() && { body: "Write the first message." }) } : {};

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!people.length || !body.trim()) return;
    setPending(true);
    setError(null);
    try {
      const created = await apiFetch<{ data: { _id: string } }>("/api/v1/conversations", {
        method: "POST",
        json: { participantIds: people, type: "admin_staff", ...(subject.trim() && { subject: subject.trim() }) },
      });
      await apiFetch(`/api/v1/conversations/${created.data._id}/messages`, { method: "POST", json: { body: body.trim() } });
      toast.success("Chat started");
      setOpen(false);
      setPeople([]);
      setSubject("");
      setBody("");
      setSubmitted(false);
      router.push(`${base}/chat?c=${created.data._id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!staff.length}>
        <MessageSquarePlus aria-hidden />
        New chat
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="New chat" description="With doctors, reception or clinic admins at your clinic.">
          <form onSubmit={start} noValidate className="space-y-5">
            <fieldset aria-describedby={errors.people ? "chat-people-error" : undefined}>
              <legend className="mb-2 text-sm font-medium">With</legend>
              <ul className="max-h-72 space-y-2 overflow-y-auto p-0.5">
                {staff.map((s) => {
                  const on = people.includes(s.id);
                  return (
                    <li key={s.id}>
                      <label
                        className={cn(
                          "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                          on ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
                        )}
                      >
                        <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={on} onChange={(e) => { const checked = e.currentTarget.checked; setPeople((p) => (checked ? [...p, s.id] : p.filter((x) => x !== s.id))); }} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium break-words">{s.name}</span>
                          <span className="block text-xs text-muted-foreground">{ROLE[s.role] ?? s.role}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <FieldError id="chat-people-error" message={errors.people} />
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="chat-subject">
                Topic <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id="chat-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.currentTarget.value)} placeholder="e.g. Saturday cover" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="chat-body">Message</Label>
              <textarea id="chat-body" rows={4} maxLength={10000} value={body} onChange={(e) => setBody(e.currentTarget.value)} className={textarea} aria-invalid={errors.body ? true : undefined} aria-describedby={errors.body ? "chat-body-error" : undefined} />
              <FieldError id="chat-body-error" message={errors.body} />
            </div>
            <FormMessage id="chat-new-message" error={error} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" size="lg" disabled={pending}>
                {pending && <Loader size="sm" label="Starting" className="text-current" />}
                Start chat
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function NewAnnouncementButton({ staffCount, base = "/admin" }: { staffCount: number; base?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const errors = submitted ? { ...(subject.trim().length < 2 && { subject: "Give it a short title." }), ...(!body.trim() && { body: "Write the announcement." }) } : {};

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (subject.trim().length < 2 || !body.trim()) return;
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: { conversation: { _id: string }; recipientCount: number } }>("/api/v1/conversations/announcements", {
        method: "POST",
        json: { subject: subject.trim(), body: body.trim() },
      });
      toast.success(`Announcement sent to ${formatCount(result.data.recipientCount)} ${result.data.recipientCount === 1 ? "person" : "people"}`);
      setOpen(false);
      setSubject("");
      setBody("");
      setSubmitted(false);
      router.push(`${base}/chat?c=${result.data.conversation._id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Megaphone aria-hidden />
        New announcement
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="New announcement" description={`Goes to everyone working at your clinic (${formatCount(staffCount)} ${staffCount === 1 ? "person" : "people"}) in MediLink, by email and by SMS.`}>
          <form onSubmit={send} noValidate className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="ann-subject">Title</Label>
              <Input id="ann-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.currentTarget.value)} placeholder="e.g. Clinic closed on Poya day" aria-invalid={errors.subject ? true : undefined} aria-describedby={errors.subject ? "ann-subject-error" : undefined} />
              <FieldError id="ann-subject-error" message={errors.subject} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ann-body">Message</Label>
              <textarea id="ann-body" rows={6} maxLength={5000} value={body} onChange={(e) => setBody(e.currentTarget.value)} className={textarea} aria-invalid={errors.body ? true : undefined} aria-describedby={errors.body ? "ann-body-error" : undefined} />
              <FieldError id="ann-body-error" message={errors.body} />
            </div>
            <FormMessage id="ann-message" error={error} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" size="lg" disabled={pending}>
                {pending && <Loader size="sm" label="Sending" className="text-current" />}
                Send announcement
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
