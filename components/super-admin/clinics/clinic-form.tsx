"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, normaliseMobile } from "@/lib/identity";
import { OpeningHoursEditor } from "./opening-hours-editor";
import { mapLink, normaliseHours, type ClinicSummary, type OpeningHour } from "./types";

// Add / edit clinic (S3). Status is changed with Deactivate / Reactivate, not in this form, because
// deactivating has to resolve future appointments first.

type Field = "name" | "code" | "address" | "city" | "phone" | "email" | "location";
const ORDER: Field[] = ["name", "code", "address", "city", "phone", "email", "location"];

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function ClinicForm({ clinic, onDone }: { clinic?: ClinicSummary; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(clinic?.name ?? "");
  const [code, setCode] = useState(clinic?.code ?? "");
  const [address, setAddress] = useState(clinic?.address ?? "");
  const [city, setCity] = useState(clinic?.city ?? "");
  const [phone, setPhone] = useState(clinic?.phone ?? "");
  const [email, setEmail] = useState(clinic?.email ?? "");
  const [lat, setLat] = useState(clinic?.location?.lat != null ? String(clinic.location.lat) : "");
  const [lng, setLng] = useState(clinic?.location?.lng != null ? String(clinic.location.lng) : "");
  const [hours, setHours] = useState<OpeningHour[]>(normaliseHours(clinic?.openingHours));
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const locationGiven = lat.trim() !== "" || lng.trim() !== "";
  const locationValid =
    !locationGiven ||
    (lat.trim() !== "" && lng.trim() !== "" && Number.isFinite(latNum) && Number.isFinite(lngNum) && Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180);
  const invalidDays = hours.filter((row) => !row.isClosed && toMinutes(row.close) <= toMinutes(row.open)).map((row) => row.dayOfWeek);

  const validate = (): Partial<Record<Field, string>> => ({
    ...(name.trim().length < 2 && { name: "Enter the clinic name." }),
    ...(!/^[A-Z0-9-]{2,16}$/.test(code.trim()) && { code: "Use 2–16 letters, numbers or dashes, e.g. CEN or KDY-2." }),
    ...(address.trim().length < 5 && { address: "Enter the street address." }),
    ...(city.trim().length < 2 && { city: "Enter the city." }),
    ...(!isValidMobile(phone) && { phone: "Enter the clinic phone number, e.g. 011 234 5678." }),
    ...(!isValidEmail(email) && { email: "Enter the clinic email address." }),
    ...(!locationValid && { location: "Enter both latitude (−90 to 90) and longitude (−180 to 180), or leave both empty." }),
  });
  const errors = submitted ? validate() : {};
  const preview = locationValid && locationGiven ? mapLink({ lat: latNum, lng: lngNum }) : null;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const found = validate();
    const first = ORDER.find((field) => found[field]);
    if (first) return document.getElementById(`clinic-${first === "location" ? "lat" : first}`)?.focus();
    if (invalidDays.length) {
      setError("Each open day needs a closing time after its opening time.");
      return;
    }
    setPending(true);
    setError(null);
    const body = {
      name: name.trim(),
      code: code.trim(),
      address: address.trim(),
      city: city.trim(),
      phone: normaliseMobile(phone),
      email: email.trim(),
      location: locationGiven ? { lat: latNum, lng: lngNum } : null,
      openingHours: hours,
    };
    try {
      await apiFetch(clinic ? `/api/v1/clinics/${clinic._id}` : "/api/v1/clinics", { method: clinic ? "PATCH" : "POST", json: body });
      toast.success(clinic ? "Clinic updated" : "Clinic added");
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  const field = (id: Field, label: string, input: React.ReactNode, hint?: string) => (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={`clinic-${id}`}>{label}</Label>
      {input}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <FieldError id={`clinic-${id}-error`} message={errors[id]} />
    </div>
  );
  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `clinic-${id}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_10rem]">
        {field("name", "Clinic name", <Input id="clinic-name" value={name} onChange={(e) => setName(e.currentTarget.value)} autoComplete="organization" {...a11y("name")} />)}
        {field("code", "Branch code", <Input id="clinic-code" value={code} onChange={(e) => setCode(e.currentTarget.value.toUpperCase())} autoComplete="off" className="font-mono" maxLength={16} {...a11y("code")} />)}
      </div>
      {field("address", "Address", <Input id="clinic-address" value={address} onChange={(e) => setAddress(e.currentTarget.value)} autoComplete="street-address" {...a11y("address")} />)}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("city", "City", <Input id="clinic-city" value={city} onChange={(e) => setCity(e.currentTarget.value)} autoComplete="address-level2" {...a11y("city")} />)}
        {field("phone", "Phone", <Input id="clinic-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.currentTarget.value)} className="tabular" {...a11y("phone")} />)}
      </div>
      {field("email", "Email", <Input id="clinic-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.currentTarget.value)} {...a11y("email")} />)}

      <fieldset aria-describedby={errors.location ? "clinic-location-error" : "clinic-location-hint"}>
        <legend className="mb-2 text-sm font-medium">
          Map location <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="clinic-lat" className="text-xs text-muted-foreground">Latitude</Label>
            <Input id="clinic-lat" inputMode="decimal" placeholder="6.9271" value={lat} onChange={(e) => setLat(e.currentTarget.value)} className="tabular" aria-invalid={errors.location ? true : undefined} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="clinic-lng" className="text-xs text-muted-foreground">Longitude</Label>
            <Input id="clinic-lng" inputMode="decimal" placeholder="79.8612" value={lng} onChange={(e) => setLng(e.currentTarget.value)} className="tabular" aria-invalid={errors.location ? true : undefined} />
          </div>
        </div>
        <p id="clinic-location-hint" className="mt-2 text-sm text-muted-foreground">
          In Google Maps, right-click the clinic and copy the two numbers.{" "}
          {preview && (
            <a href={preview} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
              <MapPin className="size-4" aria-hidden />
              Check on the map
            </a>
          )}
        </p>
        <FieldError id="clinic-location-error" message={errors.location} />
      </fieldset>

      <OpeningHoursEditor value={hours} onChange={setHours} invalidDays={submitted ? invalidDays : []} />

      <FormMessage id="clinic-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {pending ? "Saving…" : clinic ? "Save changes" : "Add clinic"}
        </Button>
      </div>
    </form>
  );
}
