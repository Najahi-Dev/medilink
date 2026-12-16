"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/forms/segmented";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

export type DoctorProfile = {
  id: string;
  specializations: { id: string; name: string }[];
  services: { id: string; name: string }[];
  consultationTypes: ("in_person" | "online")[];
  consultationDurationMinutes: number;
  qualifications: string | null;
  registrationNumber: string | null;
  experienceYears: number | null;
  languages: string[];
  biography: string | null;
};

const normalizeLanguages = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ");

const normalizeTypes = (types: ("in_person" | "online")[]) => [...new Set(types)].sort().join(",");

export function DoctorProfileForm({
  profile,
  notificationPreferences,
}: {
  profile: DoctorProfile;
  notificationPreferences: { email: boolean; sms: boolean; inApp: boolean };
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [languages, setLanguages] = useState(profile.languages.join(", "));
  const [biography, setBiography] = useState(profile.biography ?? "");
  const [consultationTypes, setConsultationTypes] = useState(profile.consultationTypes);
  const [duration, setDuration] = useState(profile.consultationDurationMinutes);
  const [preferences, setPreferences] = useState(notificationPreferences);
  const propSaved = {
    languages: profile.languages.join(", "),
    biography: (profile.biography ?? "").trim(),
    consultationTypes: profile.consultationTypes,
    duration: profile.consultationDurationMinutes,
    preferences: notificationPreferences,
  };
  const propKey = JSON.stringify({
    l: propSaved.languages,
    b: propSaved.biography,
    t: normalizeTypes(propSaved.consultationTypes),
    d: propSaved.duration,
    p: propSaved.preferences,
  });
  const [savedOverride, setSavedOverride] = useState<{ key: string; value: typeof propSaved } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saved = savedOverride?.key === propKey ? savedOverride.value : propSaved;

  const preferencesChanged =
    preferences.email !== saved.preferences.email ||
    preferences.sms !== saved.preferences.sms ||
    preferences.inApp !== saved.preferences.inApp;

  const changed =
    normalizeLanguages(languages) !== normalizeLanguages(saved.languages) ||
    biography.trim() !== saved.biography ||
    normalizeTypes(consultationTypes) !== normalizeTypes(saved.consultationTypes) ||
    duration !== saved.duration ||
    preferencesChanged;

  const cancelEdit = () => {
    setLanguages(saved.languages);
    setBiography(saved.biography);
    setConsultationTypes(saved.consultationTypes);
    setDuration(saved.duration);
    setPreferences(saved.preferences);
    setError(null);
    setSubmitted(false);
    setEditing(false);
  };

  const toggleType = (type: "in_person" | "online") =>
    setConsultationTypes((current) =>
      current.includes(type)
        ? current.length === 1
          ? current
          : current.filter((item) => item !== type)
        : [...current, type],
    );

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (!consultationTypes.length) return;
    setPending(true);
    try {
      const cleanedLanguages = languages.split(",").map((item) => item.trim()).filter(Boolean);
      const cleanedBio = biography.trim();
      await apiFetch("/api/v1/auth/profile", {
        method: "PATCH",
        json: {
          languages: cleanedLanguages,
          biography: cleanedBio,
          consultationTypes,
          consultationDurationMinutes: duration,
          notificationPreferences: preferences,
        },
      });
      setSavedOverride({
        key: propKey,
        value: {
          languages: cleanedLanguages.join(", "),
          biography: cleanedBio,
          consultationTypes,
          duration,
          preferences,
        },
      });
      setLanguages(cleanedLanguages.join(", "));
      setBiography(cleanedBio);
      toast.success("Doctor profile saved");
      setEditing(false);
      setSubmitted(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save the doctor profile. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      {editing ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="doctor-languages">Languages</Label>
              <Input id="doctor-languages" value={languages} onChange={(event) => setLanguages(event.currentTarget.value)} placeholder="English, Sinhala" />
              <p className="text-sm text-muted-foreground">Separate languages with commas.</p>
            </div>
            <Segmented
              legend="Visit length (minutes)"
              name="doctor-duration"
              value={String(duration) as "15" | "20" | "30" | "45" | "60"}
              onChange={(value) => setDuration(Number(value))}
              options={[15, 20, 30, 45, 60].map((minutes) => ({ value: String(minutes) as "15" | "20" | "30" | "45" | "60", label: String(minutes) }))}
              className="tabular"
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Consultation types</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                ["in_person", "In person"],
                ["online", "Online"],
              ] as const).map(([value, label]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    consultationTypes.includes(value) ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
                  )}
                >
                  <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={consultationTypes.includes(value)} onChange={() => toggleType(value)} />
                  <span className="font-medium">{label}</span>
                </label>
              ))}
            </div>
            {submitted && !consultationTypes.length && <FieldError id="doctor-types-error" message="Choose at least one consultation type." />}
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="doctor-biography">Biography</Label>
            <textarea
              id="doctor-biography"
              rows={5}
              maxLength={2000}
              value={biography}
              onChange={(event) => setBiography(event.currentTarget.value)}
              placeholder="Describe your clinical focus and approach"
              className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        </>
      ) : (
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Languages</dt>
            <dd className="mt-1 font-medium">{profile.languages.join(", ") || "Not added"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Visit length</dt>
            <dd className="mt-1 font-medium tabular">{profile.consultationDurationMinutes} minutes</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Consultation types</dt>
            <dd className="mt-1 font-medium">{profile.consultationTypes.map((type) => type === "online" ? "Online" : "In person").join(", ")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Experience</dt>
            <dd className="mt-1 font-medium tabular">{profile.experienceYears === null ? "Not added" : `${profile.experienceYears} years`}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Specializations</dt>
            <dd className="mt-1 font-medium">{profile.specializations.map((item) => item.name).join(", ") || "Not added"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Registration</dt>
            <dd className="mt-1 font-medium">{profile.registrationNumber || "Not added"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Qualifications</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words">{profile.qualifications || "Not added"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Services</dt>
            <dd className="mt-1 font-medium">{profile.services.map((item) => item.name).join(", ") || "No services assigned"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Biography</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words">{profile.biography || "Not added"}</dd>
          </div>
        </dl>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Notification preferences</legend>
        <div className="divide-y rounded-xl border">
          {([
            ["inApp", "In-app notifications", "New bookings and appointment changes"],
            ["email", "Email updates", "Appointment and schedule updates"],
            ["sms", "SMS updates", "Urgent appointment changes"],
          ] as const).map(([key, label, description]) => (
            <label key={key} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-[-2px] has-focus-visible:outline-ring">
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="size-5 shrink-0 accent-primary"
                checked={preferences[key]}
                onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.currentTarget.checked }))}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <FormMessage id="doctor-profile-message" error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        {editing ? (
          <>
            <Button type="button" variant="outline" onClick={cancelEdit} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending || !changed}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              Save changes
            </Button>
          </>
        ) : (
          <>
            {preferencesChanged ? (
              <>
                <Button type="button" variant="outline" onClick={() => setPreferences(saved.preferences)} disabled={pending}>Reset</Button>
                <Button type="submit" disabled={pending}>
                  {pending && <Loader size="sm" label="Saving" className="text-current" />}
                  Save preferences
                </Button>
              </>
            ) : (
              <Button type="button" onClick={() => setEditing(true)}>Edit public profile</Button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
