"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Video } from "lucide-react";
import { cn } from "cn";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { DateOfBirthInput, dateOfBirthFirstId, fromIsoDate, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidMobile, normaliseMobile } from "@/lib/identity";
import { FormMessage } from "./form-message";

// Complete profile (P3): shown once after the first sign-in (can be skipped), editable later.

export type PatientProfile = {
  name: string;
  email?: string;
  mobile?: string;
  nic?: string;
  dateOfBirth?: string;
  patientId?: string;
  gender?: string;
  address?: string;
  city?: string;
  alternativeMobile?: string;
  emergencyContact?: { name?: string; phone?: string };
  preferences?: { clinicId?: string; language?: string; consultationType?: string; timeOfDay?: string };
  medicalNotes?: string;
  notificationPreferences?: { email?: boolean; sms?: boolean };
};

export type ClinicOption = { id: string; name: string };

type Gender = "female" | "male" | "other" | "prefer_not_to_say";
type Language = "english" | "sinhala" | "tamil";
type VisitType = "in_person" | "online";
type TimeOfDay = "morning" | "afternoon" | "evening" | "any";
type NotifyChannel = "sms" | "email" | "both";

const channelOf = (prefs?: PatientProfile["notificationPreferences"]): NotifyChannel => {
  if (prefs?.sms === false) return "email";
  if (prefs?.email === false) return "sms";
  return "both";
};

const SECTION = "space-y-4 rounded-2xl border bg-card p-4 sm:p-6";
const SECTION_TITLE = "text-base font-semibold";
const TEXTAREA =
  "min-h-28 w-full rounded-lg border border-input bg-card px-3.5 py-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const normalizePhone = (value?: string) => (value?.trim() ? normaliseMobile(value) : "");

const buildSnapshot = (v: {
  name: string;
  dob: DateParts;
  gender: string;
  address: string;
  city: string;
  altMobile: string;
  emergencyName: string;
  emergencyPhone: string;
  clinicId: string;
  language: string;
  visitType: string;
  timeOfDay: string;
  notify: NotifyChannel;
  notes: string;
}) =>
  JSON.stringify({
    name: v.name.trim(),
    dob: `${v.dob.year.trim()}-${v.dob.month.trim()}-${v.dob.day.trim()}`,
    gender: v.gender,
    address: v.address.trim(),
    city: v.city.trim(),
    altMobile: normalizePhone(v.altMobile),
    emergencyName: v.emergencyName.trim(),
    emergencyPhone: normalizePhone(v.emergencyPhone),
    clinicId: v.clinicId,
    language: v.language,
    visitType: v.visitType,
    timeOfDay: v.timeOfDay,
    notify: v.notify,
    notes: v.notes.trim(),
  });

const snapshotFromProfile = (profile: PatientProfile) =>
  buildSnapshot({
    name: profile.name ?? "",
    dob: fromIsoDate(profile.dateOfBirth),
    gender: (profile.gender as Gender) ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    altMobile: profile.alternativeMobile ?? "",
    emergencyName: profile.emergencyContact?.name ?? "",
    emergencyPhone: profile.emergencyContact?.phone ?? "",
    clinicId: profile.preferences?.clinicId ?? "",
    language: (profile.preferences?.language as Language) ?? "",
    visitType: (profile.preferences?.consultationType as VisitType) ?? "",
    timeOfDay: (profile.preferences?.timeOfDay as TimeOfDay) ?? "",
    notify: channelOf(profile.notificationPreferences),
    notes: profile.medicalNotes ?? "",
  });

/** `welcome`: first sign-in (P3), saves and goes home, can be skipped. `edit`: the profile page (P16), stays put. */
export function CompleteProfileForm({ profile, clinics, mode = "welcome" }: { profile: PatientProfile; clinics: ClinicOption[]; mode?: "welcome" | "edit" }) {
  const router = useRouter();
  const [name, setName] = useState(profile.name ?? "");
  const [dob, setDob] = useState<DateParts>(fromIsoDate(profile.dateOfBirth));
  const [gender, setGender] = useState<Gender | "">((profile.gender as Gender) ?? "");
  const [address, setAddress] = useState(profile.address ?? "");
  const [city, setCity] = useState(profile.city ?? "");
  const [altMobile, setAltMobile] = useState(profile.alternativeMobile ?? "");
  const [emergencyName, setEmergencyName] = useState(profile.emergencyContact?.name ?? "");
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergencyContact?.phone ?? "");
  const [clinicId, setClinicId] = useState(profile.preferences?.clinicId ?? "");
  const [language, setLanguage] = useState<Language | "">((profile.preferences?.language as Language) ?? "");
  const [visitType, setVisitType] = useState<VisitType | "">((profile.preferences?.consultationType as VisitType) ?? "");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | "">((profile.preferences?.timeOfDay as TimeOfDay) ?? "");
  const [notify, setNotify] = useState<NotifyChannel>(channelOf(profile.notificationPreferences));
  const [notes, setNotes] = useState(profile.medicalNotes ?? "");
  const profileSnapshot = snapshotFromProfile(profile);
  const [savedOverride, setSavedOverride] = useState<{ base: string; value: string } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const savedSnapshot = savedOverride?.base === profileSnapshot ? savedOverride.value : profileSnapshot;

  const currentSnapshot = buildSnapshot({
    name,
    dob,
    gender,
    address,
    city,
    altMobile,
    emergencyName,
    emergencyPhone,
    clinicId,
    language,
    visitType,
    timeOfDay,
    notify,
    notes,
  });
  const hasChanges = currentSnapshot !== savedSnapshot;

  const errors = submitted
    ? {
        name: name.trim().length >= 2 ? null : "Enter your full name.",
        dob: toIsoDate(dob) ? null : "Enter a real date of birth, e.g. 04 / 09 / 1986.",
        altMobile: !altMobile || isValidMobile(altMobile) ? null : "Enter a valid phone number, e.g. 077 123 4567, or leave it empty.",
        emergencyPhone: !emergencyPhone || isValidMobile(emergencyPhone) ? null : "Enter a valid phone number, e.g. 077 123 4567, or leave it empty.",
      }
    : { name: null, dob: null, altMobile: null, emergencyPhone: null };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (name.trim().length < 2) return document.getElementById("cp-name")?.focus();
    if (!toIsoDate(dob)) return document.getElementById(dateOfBirthFirstId("cp-dob"))?.focus();
    if (altMobile && !isValidMobile(altMobile)) return document.getElementById("cp-alt")?.focus();
    if (emergencyPhone && !isValidMobile(emergencyPhone)) return document.getElementById("cp-em-phone")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/auth/patients/profile", {
        method: "PATCH",
        json: {
          name: name.trim(),
          dateOfBirth: toIsoDate(dob),
          gender,
          address: address.trim(),
          city: city.trim(),
          alternativeMobile: altMobile ? normaliseMobile(altMobile) : "",
          emergencyContact: { name: emergencyName.trim(), phone: emergencyPhone ? normaliseMobile(emergencyPhone) : "" },
          preferences: { clinicId, language, consultationType: visitType, timeOfDay },
          notificationChannel: notify,
          medicalNotes: notes.trim(),
        },
      });
      if (mode === "edit") {
        setSavedOverride({ base: profileSnapshot, value: currentSnapshot });
        setSubmitted(false);
        toast.success("Profile saved");
        setPending(false);
        router.refresh();
      } else {
        router.replace("/patient");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 422 ? "Some details aren't valid. Check the highlighted fields." : err.message) : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {/* Personal */}
      <section className={SECTION} aria-labelledby="cp-personal">
        <h2 id="cp-personal" className={SECTION_TITLE}>Personal details</h2>
        <div className="space-y-2">
          <Label htmlFor="cp-name">Full name</Label>
          <Input id="cp-name" autoComplete="name" value={name} onChange={(e) => setName(e.currentTarget.value)} aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? "cp-name-error" : undefined} />
          <FieldError id="cp-name-error" message={errors.name} />
        </div>
        <div>
          <DateOfBirthInput idPrefix="cp-dob" value={dob} onChange={setDob} errorId="cp-dob-error" invalid={!!errors.dob} />
          <FieldError id="cp-dob-error" message={errors.dob} />
        </div>
        <ChoiceCards legend="Gender" name="cp-gender" optional value={gender} onChange={setGender} options={[
          { value: "female", label: "Female" },
          { value: "male", label: "Male" },
          { value: "other", label: "Other" },
          { value: "prefer_not_to_say", label: "Prefer not to say" },
        ]} />
        {profile.nic && (
          <p className="text-sm text-muted-foreground">
            NIC <span className="tabular font-medium text-foreground">{profile.nic}</span> · To change it, contact the clinic.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="space-y-2">
            <Label htmlFor="cp-address">Address <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="cp-address" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.currentTarget.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cp-city">City <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="cp-city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.currentTarget.value)} />
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className={SECTION} aria-labelledby="cp-contact">
        <h2 id="cp-contact" className={SECTION_TITLE}>Contact</h2>
        <p className="text-sm text-muted-foreground">
          Mobile <span className="tabular font-medium text-foreground">{profile.mobile ?? "-"}</span> · Email{" "}
          <span className="font-medium break-all text-foreground">{profile.email ?? "-"}</span>
          <br />
          {mode === "edit" ? "Change them under Mobile and email; we send a code to confirm the new one." : "You can change these from your profile; we'll send a code to confirm the new one."}
        </p>
        <div className="space-y-2">
          <Label htmlFor="cp-alt">Alternative phone <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="cp-alt" type="tel" inputMode="tel" autoComplete="tel" value={altMobile} onChange={(e) => setAltMobile(e.currentTarget.value)} aria-invalid={!!errors.altMobile || undefined} aria-describedby={errors.altMobile ? "cp-alt-error" : undefined} className="tabular" />
          <FieldError id="cp-alt-error" message={errors.altMobile} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="cp-em-name">Emergency contact name <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="cp-em-name" autoComplete="off" value={emergencyName} onChange={(e) => setEmergencyName(e.currentTarget.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cp-em-phone">Emergency contact phone <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="cp-em-phone" type="tel" inputMode="tel" autoComplete="off" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.currentTarget.value)} aria-invalid={!!errors.emergencyPhone || undefined} aria-describedby={errors.emergencyPhone ? "cp-em-phone-error" : undefined} className="tabular" />
            <FieldError id="cp-em-phone-error" message={errors.emergencyPhone} />
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className={SECTION} aria-labelledby="cp-prefs">
        <h2 id="cp-prefs" className={SECTION_TITLE}>Preferences</h2>
        {clinics.length > 0 && clinics.length <= 5 ? (
          <ChoiceCards legend="Preferred clinic" name="cp-clinic" optional value={clinicId} onChange={setClinicId}
            options={clinics.map((clinic) => ({ value: clinic.id, label: clinic.name, icon: Building2 }))} />
        ) : clinics.length > 5 ? (
          <div className="space-y-2">
            <Label htmlFor="cp-clinic">Preferred clinic <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <select id="cp-clinic" value={clinicId} onChange={(e) => setClinicId(e.currentTarget.value)}
              className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11">
              <option value="">No preference</option>
              {clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
            </select>
          </div>
        ) : null}
        <ChoiceCards legend="Preferred language" name="cp-language" optional columns={3} value={language} onChange={setLanguage} options={[
          { value: "english", label: "English" },
          { value: "sinhala", label: "සිංහල (Sinhala)" },
          { value: "tamil", label: "தமிழ் (Tamil)" },
        ]} />
        <ChoiceCards legend="Preferred consultation" name="cp-visit" optional value={visitType} onChange={setVisitType} options={[
          { value: "in_person", label: "In person", icon: Building2 },
          { value: "online", label: "Online (video)", icon: Video },
        ]} />
        <ChoiceCards legend="Send reminders by" name="cp-notify" columns={3} value={notify} onChange={setNotify} options={[
          { value: "sms", label: "SMS" },
          { value: "email", label: "Email" },
          { value: "both", label: "Both" },
        ]} />
        <ChoiceCards legend="Best time for appointments" name="cp-time" optional columns={4} value={timeOfDay} onChange={setTimeOfDay} options={[
          { value: "morning", label: "Morning" },
          { value: "afternoon", label: "Afternoon" },
          { value: "evening", label: "Evening" },
          { value: "any", label: "Any time" },
        ]} />
      </section>

      {/* Medical notes */}
      <section className={SECTION} aria-labelledby="cp-medical">
        <h2 id="cp-medical" className={SECTION_TITLE}>Health information <span className="font-normal text-muted-foreground">(optional)</span></h2>
        <div className="space-y-2">
          <Label htmlFor="cp-notes">Allergies or anything your doctor should know</Label>
          <textarea id="cp-notes" value={notes} maxLength={2000} onChange={(e) => setNotes(e.currentTarget.value)} className={TEXTAREA} aria-describedby="cp-notes-hint" />
          <p id="cp-notes-hint" className="text-sm text-muted-foreground">Only your doctors and clinic staff can see this.</p>
        </div>
      </section>

      <FormMessage id="cp-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {mode === "welcome" && (
          <Link href="/patient" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full sm:w-auto")}>
            Skip for now
          </Link>
        )}
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending || (mode === "edit" && !hasChanges)}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Save and continue"}
        </Button>
      </div>
    </form>
  );
}
