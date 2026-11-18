"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { mapLink } from "@/components/super-admin/clinics/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, normaliseMobile } from "@/lib/identity";
import type { MyClinic } from "./types";

// Contact details and map pin for the clinic admin's own clinic (C8). PATCH /clinic.

type Field = "address" | "city" | "phone" | "email" | "location";
const ORDER: Field[] = ["address", "city", "phone", "email", "location"];

export function ClinicContactForm({ clinic }: { clinic: MyClinic }) {
  const router = useRouter();
  const [address, setAddress] = useState(clinic.address ?? "");
  const [city, setCity] = useState(clinic.city ?? "");
  const [phone, setPhone] = useState(clinic.phone ?? "");
  const [email, setEmail] = useState(clinic.email ?? "");
  const [lat, setLat] = useState(clinic.location ? String(clinic.location.lat) : "");
  const [lng, setLng] = useState(clinic.location ? String(clinic.location.lng) : "");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const locationGiven = lat.trim() !== "" || lng.trim() !== "";
  const locationValid =
    !locationGiven ||
    (lat.trim() !== "" && lng.trim() !== "" && Number.isFinite(latNum) && Number.isFinite(lngNum) && Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180);

  const validate = (): Partial<Record<Field, string>> => ({
    ...(address.trim().length < 5 && { address: "Enter the street address." }),
    ...(city.trim().length < 2 && { city: "Enter the city." }),
    ...(!isValidMobile(phone) && { phone: "Enter the clinic phone number, e.g. 011 234 5678." }),
    ...(!isValidEmail(email) && { email: "Enter the clinic email address, e.g. central@example.com." }),
    ...(!locationValid && { location: "Enter both latitude (-90 to 90) and longitude (-180 to 180), or leave both empty." }),
  });
  const errors = submitted ? validate() : {};
  const preview = locationValid && locationGiven ? mapLink({ lat: latNum, lng: lngNum }) : null;

  const dirty =
    address !== (clinic.address ?? "") ||
    city !== (clinic.city ?? "") ||
    phone !== (clinic.phone ?? "") ||
    email !== (clinic.email ?? "") ||
    lat !== (clinic.location ? String(clinic.location.lat) : "") ||
    lng !== (clinic.location ? String(clinic.location.lng) : "");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((field) => validate()[field]);
    if (first) return document.getElementById(`contact-${first === "location" ? "lat" : first}`)?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/clinic", {
        method: "PATCH",
        json: {
          address: address.trim(),
          city: city.trim(),
          phone: normaliseMobile(phone),
          email: email.trim(),
          location: locationGiven ? { lat: latNum, lng: lngNum } : null,
        },
      });
      toast.success("Clinic details saved");
      setSubmitted(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const field = (id: Field, label: string, input: React.ReactNode) => (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={`contact-${id}`}>{label}</Label>
      {input}
      <FieldError id={`contact-${id}-error`} message={errors[id]} />
    </div>
  );
  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `contact-${id}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {field("address", "Address", <Input id="contact-address" value={address} onChange={(e) => setAddress(e.currentTarget.value)} autoComplete="street-address" {...a11y("address")} />)}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("city", "City", <Input id="contact-city" value={city} onChange={(e) => setCity(e.currentTarget.value)} autoComplete="address-level2" {...a11y("city")} />)}
        {field(
          "phone",
          "Phone",
          <Input id="contact-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.currentTarget.value)} className="tabular" {...a11y("phone")} />,
        )}
      </div>
      {field(
        "email",
        "Email",
        <Input
          id="contact-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          {...a11y("email")}
        />,
      )}

      <fieldset aria-describedby={errors.location ? "contact-location-error" : "contact-location-hint"}>
        <legend className="mb-2 text-sm font-medium">
          Map location <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="contact-lat" className="text-xs text-muted-foreground">
              Latitude
            </Label>
            <Input id="contact-lat" inputMode="decimal" placeholder="6.9271" value={lat} onChange={(e) => setLat(e.currentTarget.value)} className="tabular" aria-invalid={errors.location ? true : undefined} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="contact-lng" className="text-xs text-muted-foreground">
              Longitude
            </Label>
            <Input id="contact-lng" inputMode="decimal" placeholder="79.8612" value={lng} onChange={(e) => setLng(e.currentTarget.value)} className="tabular" aria-invalid={errors.location ? true : undefined} />
          </div>
        </div>
        <p id="contact-location-hint" className="mt-2 text-sm text-muted-foreground">
          Patients use this to find you. In Google Maps, right-click the clinic and copy the two numbers.{" "}
          {preview && (
            <a href={preview} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
              <MapPin className="size-4" aria-hidden />
              Check on the map
            </a>
          )}
        </p>
        <FieldError id="contact-location-error" message={errors.location} />
      </fieldset>

      <FormMessage id="contact-form-message" error={error} />
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending || !dirty} className="w-full sm:w-auto">
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          Save contact details
        </Button>
      </div>
    </form>
  );
}
