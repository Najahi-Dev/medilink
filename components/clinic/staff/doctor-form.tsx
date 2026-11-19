"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Video } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, normaliseMobile } from "@/lib/identity";
import type { DoctorRow, Option, VisitType } from "./types";

// Add or edit a doctor (C4). New doctors get a temporary password by email (onCreated receives it).
// POST /clinic/doctors or PATCH /clinic/doctors/:id.

type Field = "name" | "email" | "mobile" | "nic" | "types" | "length" | "experience" | "services";
const ORDER: Field[] = ["name", "email", "mobile", "nic", "types", "length", "experience", "services"];
const LENGTHS = [10, 15, 20, 30, 45, 60];

const chip = (on: boolean) =>
  cn(
    "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
    on ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
  );

export function DoctorForm({
  doctor,
  specializations,
  services,
  onDone,
  onCreated,
}: {
  doctor?: DoctorRow;
  specializations: Option[];
  services: Option[];
  onDone: () => void;
  onCreated?: (result: { email: string; temporaryPassword?: string }) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(doctor?.name ?? "");
  const [email, setEmail] = useState(doctor?.email ?? "");
  const [mobile, setMobile] = useState(doctor?.mobile ?? "");
  const [nic, setNic] = useState("");
  const [specs, setSpecs] = useState<string[]>(doctor?.specializations.map((s) => s.id) ?? []);
  const [qualifications, setQualifications] = useState(doctor?.qualifications ?? "");
  const [registration, setRegistration] = useState(doctor?.registrationNumber ?? "");
  const [experience, setExperience] = useState(doctor?.experienceYears != null ? String(doctor.experienceYears) : "");
  const [languages, setLanguages] = useState((doctor?.languages ?? []).join(", "));
  const [types, setTypes] = useState<VisitType[]>(doctor?.consultationTypes ?? ["in_person"]);
  const [length, setLength] = useState(String(doctor?.consultationDurationMinutes ?? 15));
  const [allServices, setAllServices] = useState(doctor ? doctor.offersAllServices : true);
  const [serviceIds, setServiceIds] = useState<string[]>(doctor?.services.filter((s) => s.isActive).map((s) => s.id) ?? []);
  const [biography, setBiography] = useState(doctor?.biography ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const lengthNum = Number(length);
  const experienceNum = Number(experience);
  const validate = (): Partial<Record<Field, string>> => ({
    ...(name.trim().length < 2 && { name: "Enter the doctor's full name, e.g. Dr Nimal Perera." }),
    ...(!doctor && !isValidEmail(email) && { email: "Enter their email address. They sign in with it." }),
    ...(mobile.trim() && !isValidMobile(mobile) && { mobile: "Enter a phone number like 077 123 4567, or leave it empty." }),
    ...(!doctor && nic.trim() && !/^\d{9}[VvXx]$|^\d{12}$/.test(nic.trim()) && { nic: "Enter an NIC like 851234567V or 198512345678, or leave it empty." }),
    ...(!types.length && { types: "Choose at least one way patients can see this doctor." }),
    ...(!(Number.isInteger(lengthNum) && lengthNum >= 5 && lengthNum <= 240) && { length: "Enter a visit length from 5 to 240 minutes." }),
    ...(experience.trim() && !(Number.isInteger(experienceNum) && experienceNum >= 0 && experienceNum <= 70) && { experience: "Enter whole years from 0 to 70." }),
    ...(!allServices && !serviceIds.length && { services: "Choose at least one service, or offer every service." }),
  });
  const errors = submitted ? validate() : {};
  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `doctor-${id}-error` : undefined });
  const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((field) => validate()[field]);
    if (first) {
      const target = { types: "doctor-type-in_person", services: "doctor-services-all" } as Record<string, string>;
      return document.getElementById(target[first] ?? `doctor-${first}`)?.focus();
    }
    setPending(true);
    setError(null);
    const body = {
      name: name.trim(),
      ...(!doctor && { email: email.trim(), ...(nic.trim() && { nic: nic.trim() }) }),
      mobile: mobile.trim() ? normaliseMobile(mobile) : "",
      specializations: specs,
      qualifications: qualifications.trim() || null,
      registrationNumber: registration.trim() || null,
      experienceYears: experience.trim() ? experienceNum : null,
      languages: languages.split(",").map((l) => l.trim()).filter(Boolean),
      consultationTypes: types,
      consultationDurationMinutes: lengthNum,
      serviceIds: allServices ? [] : serviceIds,
      biography: biography.trim() || null,
    };
    try {
      const result = await apiFetch<{ data: { email: string; temporaryPassword?: string } }>(doctor ? `/api/v1/clinic/doctors/${doctor.id}` : "/api/v1/clinic/doctors", {
        method: doctor ? "PATCH" : "POST",
        json: body,
      });
      router.refresh();
      if (doctor) {
        toast.success(`${body.name} saved`);
        onDone();
      } else onCreated?.(result.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  const text = (id: "name" | "email", label: string, value: string, set: (v: string) => void, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={`doctor-${id}`}>{label}</Label>
      <Input id={`doctor-${id}`} value={value} onChange={(e) => set(e.currentTarget.value)} {...props} {...a11y(id)} />
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <FieldError id={`doctor-${id}-error`} message={errors[id]} />
    </div>
  );
  const optional = (label: string) => (
    <>
      {label} <span className="font-normal text-muted-foreground">(optional)</span>
    </>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <fieldset className="space-y-5">
        <legend className="mb-3 text-base font-semibold">Account</legend>
        {text("name", "Full name", name, setName, { autoComplete: "off", maxLength: 120 })}
        {doctor ? (
          <p className="text-sm text-muted-foreground">
            Signs in with <span className="font-medium text-foreground">{doctor.email}</span>. Only a super admin can change it.
          </p>
        ) : (
          text("email", "Email", email, setEmail, { type: "email", inputMode: "email", autoComplete: "off", autoCapitalize: "none", spellCheck: false }, "They sign in with this. Their temporary password is sent here.")
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="doctor-mobile">{optional("Phone")}</Label>
            <Input id="doctor-mobile" type="tel" inputMode="tel" autoComplete="off" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} className="tabular" {...a11y("mobile")} />
            <FieldError id="doctor-mobile-error" message={errors.mobile} />
          </div>
          {!doctor && (
            <div className="min-w-0 space-y-2">
              <Label htmlFor="doctor-nic">{optional("NIC")}</Label>
              <Input id="doctor-nic" value={nic} autoComplete="off" onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} className="font-mono" {...a11y("nic")} />
              <FieldError id="doctor-nic-error" message={errors.nic} />
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-3 text-base font-semibold">What patients see</legend>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{optional("Specialties")}</legend>
          {specializations.length ? (
            <div className="flex flex-wrap gap-2">
              {specializations.map((s) => {
                const on = specs.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={cn(
                      "inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-10",
                      on ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong hover:bg-accent",
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={(e) => { const checked = e.currentTarget.checked; setSpecs((x) => toggle(x, s.id, checked)); }} />
                    {s.name}
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No specialties yet. A super admin adds them.</p>
          )}
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="doctor-qualifications">{optional("Qualifications")}</Label>
            <Input id="doctor-qualifications" value={qualifications} placeholder="MBBS, MD" maxLength={200} onChange={(e) => setQualifications(e.currentTarget.value)} />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="doctor-registration">{optional("SLMC registration number")}</Label>
            <Input id="doctor-registration" value={registration} maxLength={40} onChange={(e) => setRegistration(e.currentTarget.value)} className="font-mono" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="doctor-experience">{optional("Years of experience")}</Label>
            <Input id="doctor-experience" inputMode="numeric" pattern="[0-9]*" value={experience} onChange={(e) => setExperience(e.currentTarget.value)} className="tabular" {...a11y("experience")} />
            <FieldError id="doctor-experience-error" message={errors.experience} />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="doctor-languages">{optional("Languages")}</Label>
            <Input id="doctor-languages" value={languages} placeholder="Sinhala, English" onChange={(e) => setLanguages(e.currentTarget.value)} />
            <p className="text-sm text-muted-foreground">Separate with commas.</p>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="doctor-bio">{optional("About the doctor")}</Label>
          <textarea
            id="doctor-bio"
            value={biography}
            maxLength={2000}
            rows={3}
            onChange={(e) => setBiography(e.currentTarget.value)}
            className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-3 text-base font-semibold">Visits</legend>
        <fieldset aria-describedby={errors.types ? "doctor-types-error" : undefined}>
          <legend className="mb-2 text-sm font-medium">How patients can see this doctor</legend>
          <div className="grid gap-2 min-[360px]:grid-cols-2">
            {(["in_person", "online"] as const).map((type) => {
              const Icon = type === "online" ? Video : Building2;
              return (
                <label key={type} className={chip(types.includes(type))}>
                  <input id={`doctor-type-${type}`} type="checkbox" className="size-5 shrink-0 accent-primary" checked={types.includes(type)} onChange={(e) => { const checked = e.currentTarget.checked; setTypes((t) => toggle(t, type, checked)); }} />
                  <Icon className="size-5 shrink-0 text-brand" aria-hidden />
                  <span className="font-medium">{type === "online" ? "Video visit" : "In person at the clinic"}</span>
                </label>
              );
            })}
          </div>
          <FieldError id="doctor-types-error" message={errors.types} />
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="doctor-length">Usual visit length (minutes)</Label>
          <Input id="doctor-length" inputMode="numeric" pattern="[0-9]*" value={length} onChange={(e) => setLength(e.currentTarget.value)} className="w-32 tabular" {...a11y("length")} />
          <div className="flex flex-wrap gap-1.5" aria-label="Common lengths">
            {LENGTHS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setLength(String(m))}
                aria-pressed={lengthNum === m}
                className={cn(
                  "h-12 rounded-full border px-3 text-sm font-medium tabular outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-8",
                  lengthNum === m ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong hover:bg-accent",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Used for their time slots when a schedule is set.</p>
          <FieldError id="doctor-length-error" message={errors.length} />
        </div>

        <fieldset aria-describedby={errors.services ? "doctor-services-error" : undefined}>
          <legend className="mb-2 text-sm font-medium">Services they offer</legend>
          <div className="grid gap-2 min-[360px]:grid-cols-2">
            <label className={chip(allServices)}>
              <input id="doctor-services-all" type="radio" name="doctor-services" className="size-5 shrink-0 accent-primary" checked={allServices} onChange={() => setAllServices(true)} />
              <span className="font-medium">Every service</span>
            </label>
            <label className={chip(!allServices)}>
              <input type="radio" name="doctor-services" className="size-5 shrink-0 accent-primary" checked={!allServices} onChange={() => setAllServices(false)} />
              <span className="font-medium">Only some services</span>
            </label>
          </div>
          {!allServices &&
            (services.length ? (
              <ul className="mt-3 space-y-2">
                {services.map((s) => (
                  <li key={s.id}>
                    <label className={chip(serviceIds.includes(s.id))}>
                      <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={serviceIds.includes(s.id)} onChange={(e) => { const checked = e.currentTarget.checked; setServiceIds((x) => toggle(x, s.id, checked)); }} />
                      <span className="font-medium break-words">{s.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No active services yet. Add them on the Services page.</p>
            ))}
          <FieldError id="doctor-services-error" message={errors.services} />
        </fieldset>
      </fieldset>

      <FormMessage id="doctor-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {doctor ? "Save doctor" : "Add doctor"}
        </Button>
      </div>
    </form>
  );
}
