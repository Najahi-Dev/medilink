"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, IdCard, Mail, MessageSquare, Phone, Send, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { OtpInput } from "@/components/auth/otp-input";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { DateOfBirthInput, EMPTY_DATE, dateOfBirthFirstId, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, isValidNic } from "@/lib/identity";

// Patient ID recovery and contact changes at the desk (RC-3). First the patient proves who they
// are with their NIC card and date of birth (a mismatch is audited and flagged). Then the desk can
// send the Patient ID again, or change the mobile number or email: a code goes to the NEW contact
// and the patient reads it out, so nobody can redirect someone else's account. Every call re-sends
// the NIC and date of birth: nothing is remembered between requests.
// POST /clinic/patients/:id/verify-identity, /contact/send-code, /contact/verify, /resend-id.

type Verified = { id: string; name: string; patientId: string; email: string | null; mobile: string | null; isActive: boolean };
type Channel = "sms" | "email" | "both";
type ContactField = "mobile" | "email";

const message = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");

export function DeskRecovery({ patientId, base = "/reception" }: { patientId: string; base?: string }) {
  const [nic, setNic] = useState("");
  const [dob, setDob] = useState<DateParts>(EMPTY_DATE);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState<Verified | null>(null);
  const router = useRouter();
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (verified) resultRef.current?.focus();
  }, [verified]);

  const errors = submitted
    ? { ...(!isValidNic(nic) && { nic: "Enter the NIC from the card: 9 digits with V or X, or 12 digits." }), ...(!toIsoDate(dob) && { dob: "Enter a real date of birth, e.g. 04 / 09 / 1986." }) }
    : {};
  const identity = { nic: nic.trim(), dateOfBirth: toIsoDate(dob) };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!isValidNic(nic)) return document.getElementById("rc-nic")?.focus();
    if (!toIsoDate(dob)) return document.getElementById(dateOfBirthFirstId("rc-dob"))?.focus();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: Verified }>(`/api/v1/clinic/patients/${patientId}/verify-identity`, { method: "POST", json: identity });
      setVerified(result.data);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  if (!verified) {
    return (
      <form onSubmit={verify} noValidate className="max-w-xl space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.01em]">Confirm who they are</h2>
            <p className="max-w-[55ch] text-sm text-muted-foreground">Ask for their NIC card. Enter the number and date of birth exactly as printed.</p>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rc-nic">NIC number</Label>
          <Input id="rc-nic" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={nic} onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} aria-invalid={errors.nic ? true : undefined} aria-describedby={errors.nic ? "rc-nic-error" : undefined} className="tabular sm:max-w-72" />
          <FieldError id="rc-nic-error" message={errors.nic} />
        </div>
        <div>
          <DateOfBirthInput idPrefix="rc-dob" value={dob} onChange={setDob} errorId="rc-dob-error" invalid={!!errors.dob} autoCompleteOff />
          <FieldError id="rc-dob-error" message={errors.dob} />
        </div>
        <FormMessage id="rc-verify-message" error={error} />
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? <Loader size="sm" label="Checking" className="text-current" /> : <ShieldCheck aria-hidden />}
          Confirm identity
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="rc-who" className="rounded-2xl border-2 border-status-conf-border bg-status-conf-bg p-4 sm:p-6">
        <h2 id="rc-who" ref={resultRef} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em] text-status-conf-fg outline-none">
          <ShieldCheck className="size-5" aria-hidden />
          Identity confirmed
        </h2>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="font-semibold break-words">{verified.name}</p>
            <p className="text-sm text-muted-foreground">
              {verified.mobile && <span className="tabular">{verified.mobile}</span>}
              {verified.mobile && verified.email && " · "}
              {verified.email}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Patient ID</p>
            <p className="font-mono text-2xl font-semibold tracking-[0.12em] tabular">{verified.patientId}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {verified.isActive && (
            <Link href={`${base}/book?patient=${verified.id}`} className={buttonVariants()}>
              <CalendarPlus aria-hidden />
              Book appointment
            </Link>
          )}
          <Link href={`${base}/patients/${verified.id}`} className={buttonVariants({ variant: "outline" })}>
            <UserRound aria-hidden />
            Open patient
          </Link>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ResendId patientId={patientId} identity={identity} verified={verified} />
        <ChangeContact patientId={patientId} identity={identity} onChanged={(next) => setVerified({ ...verified, ...next })} />
      </div>
    </div>
  );
}

function Panel({ id, icon: Icon, title, hint, children }: { id: string; icon: typeof IdCard; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div>
        <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
          <Icon className="size-5 text-brand" aria-hidden />
          {title}
        </h2>
        <p className="mt-1 max-w-[55ch] text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

function ResendId({ patientId, identity, verified }: { patientId: string; identity: { nic: string; dateOfBirth: string | null }; verified: Verified }) {
  const options = [
    ...(verified.mobile ? [{ value: "sms" as const, label: "Text message", icon: MessageSquare }] : []),
    ...(verified.email ? [{ value: "email" as const, label: "Email", icon: Mail }] : []),
    ...(verified.mobile && verified.email ? [{ value: "both" as const, label: "Both", icon: Send }] : []),
  ];
  const [channel, setChannel] = useState<Channel | "">(options[0]?.value ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!channel) return;
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/clinic/patients/${patientId}/resend-id`, { method: "POST", json: { ...identity, channel } });
      toast.success("Patient ID sent", { description: channel === "both" ? "By text message and email." : channel === "sms" ? "By text message." : "By email." });
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <Panel id="rc-resend" icon={IdCard} title="Send the Patient ID again" hint="Goes to the contact details on their account. You can also read it out from above.">
      {options.length ? (
        <>
          <ChoiceCards legend="Send by" name="rc-channel" options={options} value={channel} onChange={setChannel} columns={options.length === 3 ? 3 : 2} />
          <FormMessage id="rc-resend-message" error={error} />
          <Button variant="outline" size="lg" onClick={send} disabled={pending || !channel} className="w-full sm:w-auto">
            {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
            Send Patient ID
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">They have no mobile number or email yet. Add one first.</p>
      )}
    </Panel>
  );
}

function ChangeContact({
  patientId,
  identity,
  onChanged,
}: {
  patientId: string;
  identity: { nic: string; dateOfBirth: string | null };
  onChanged: (next: { email: string | null; mobile: string | null }) => void;
}) {
  const [field, setField] = useState<ContactField>("mobile");
  const [value, setValue] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = field === "email" ? isValidEmail(value) : isValidMobile(value);
  const valueError = submitted && !valid ? (field === "email" ? "Enter the new email, e.g. name@example.com." : "Enter the new mobile number, e.g. 077 123 4567.") : null;

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return document.getElementById("rc-contact")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/clinic/patients/${patientId}/contact/send-code`, { method: "POST", json: { ...identity, field, value: value.trim() } });
      setSentTo(value.trim());
      setCode("");
      toast.success(field === "email" ? "Code sent to the new email" : "Code sent to the new number");
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError("Enter the 6-digit code the patient received.");
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: { email: string | null; mobile: string | null } }>(`/api/v1/clinic/patients/${patientId}/contact/verify`, { method: "POST", json: { field, code } });
      const mask = { email: result.data.email ? `${result.data.email.slice(0, 1)}•••@${result.data.email.split("@")[1]}` : null, mobile: result.data.mobile ? `•••• ${result.data.mobile.slice(-4)}` : null };
      onChanged(mask);
      toast.success(field === "email" ? "Email updated" : "Mobile number updated");
      setSentTo(null);
      setValue("");
      setSubmitted(false);
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <Panel id="rc-contact-title" icon={Phone} title="Change mobile number or email" hint="We send a code to the new contact. The patient reads it out to you to confirm it's theirs.">
      {sentTo ? (
        <form onSubmit={confirm} noValidate className="space-y-4">
          <p className="text-sm">
            Code sent to <span className="font-medium break-words tabular">{sentTo}</span>. It expires in a few minutes.
          </p>
          <div className="space-y-2">
            <p id="rc-code-label" className="text-sm font-medium">
              6-digit code
            </p>
            <OtpInput value={code} onChange={setCode} labelledBy="rc-code-label" />
          </div>
          <FormMessage id="rc-code-message" error={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="ghost" size="lg" onClick={() => setSentTo(null)} disabled={pending}>
              Use a different {field === "email" ? "email" : "number"}
            </Button>
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Loader size="sm" label="Checking" className="text-current" />}
              Confirm change
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={sendCode} noValidate className="space-y-4">
          <ChoiceCards
            legend="What changes"
            name="rc-field"
            options={[
              { value: "mobile", label: "Mobile number", icon: Phone },
              { value: "email", label: "Email", icon: Mail },
            ]}
            value={field}
            onChange={(next) => {
              setField(next);
              setValue("");
              setSubmitted(false);
            }}
          />
          <div className="space-y-2">
            <Label htmlFor="rc-contact">{field === "email" ? "New email" : "New mobile number"}</Label>
            <Input
              id="rc-contact"
              type={field === "email" ? "email" : "tel"}
              inputMode={field === "email" ? "email" : "tel"}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={field === "email" ? "name@example.com" : "077 123 4567"}
              value={value}
              onChange={(e) => setValue(e.currentTarget.value)}
              aria-invalid={valueError ? true : undefined}
              aria-describedby={valueError ? "rc-contact-error" : undefined}
              className={cn(field === "mobile" && "tabular")}
            />
            <FieldError id="rc-contact-error" message={valueError} />
          </div>
          <FormMessage id="rc-send-message" error={error} />
          <Button type="submit" variant="outline" size="lg" disabled={pending} className="w-full sm:w-auto">
            {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
            Send code
          </Button>
        </form>
      )}
    </Panel>
  );
}
