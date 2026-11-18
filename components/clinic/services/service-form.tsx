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
import { VISIT_LABEL, type ClinicService, type ServiceDoctor, type VisitType } from "./types";

// Add or edit a service (C7): name, description, length, fee, visit types and the doctors who offer it.
// POST /clinic/services or PATCH /clinic/services/:id.

type Field = "name" | "duration" | "price" | "types";
const ORDER: Field[] = ["name", "duration", "price", "types"];
const LENGTHS = [10, 15, 20, 30, 45, 60];

export function ServiceForm({
  service,
  doctors,
  currency,
  onDone,
}: {
  service?: ClinicService;
  doctors: ServiceDoctor[];
  currency: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [duration, setDuration] = useState(String(service?.durationMinutes ?? 15));
  const [price, setPrice] = useState(service ? String(service.price) : "");
  const [types, setTypes] = useState<VisitType[]>(service?.consultationTypes ?? ["in_person"]);
  const [doctorIds, setDoctorIds] = useState<string[]>(
    service ? service.doctors.map((d) => d.id) : doctors.filter((d) => d.offersAll).map((d) => d.id),
  );
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const durationNum = Number(duration);
  const priceNum = Number(price);
  const validate = (): Partial<Record<Field, string>> => ({
    ...(name.trim().length < 2 && { name: "Enter the service name, e.g. General consultation." }),
    ...(!(Number.isInteger(durationNum) && durationNum >= 5 && durationNum <= 240) && { duration: "Enter a length from 5 to 240 minutes." }),
    ...(!(price.trim() !== "" && Number.isFinite(priceNum) && priceNum >= 0) && { price: "Enter the fee, or 0 if it's free." }),
    ...(!types.length && { types: "Choose at least one way patients can have this visit." }),
  });
  const errors = submitted ? validate() : {};
  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `service-${id}-error` : undefined });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((field) => validate()[field]);
    if (first) return document.getElementById(first === "types" ? "service-type-in_person" : `service-${first}`)?.focus();
    setPending(true);
    setError(null);
    const body = {
      name: name.trim(),
      description: description.trim() || null,
      durationMinutes: durationNum,
      price: priceNum,
      consultationTypes: types,
      doctorIds,
    };
    try {
      await apiFetch(service ? `/api/v1/clinic/services/${service.id}` : "/api/v1/clinic/services", { method: service ? "PATCH" : "POST", json: body });
      toast.success(service ? `${body.name} saved` : `${body.name} added`);
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="service-name">Service name</Label>
        <Input id="service-name" value={name} maxLength={120} onChange={(e) => setName(e.currentTarget.value)} autoComplete="off" {...a11y("name")} />
        <FieldError id="service-name-error" message={errors.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="service-description">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea
          id="service-description"
          value={description}
          maxLength={500}
          rows={3}
          onChange={(e) => setDescription(e.currentTarget.value)}
          className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          aria-describedby="service-description-hint"
        />
        <p id="service-description-hint" className="text-sm text-muted-foreground">
          Patients see this when they choose a service.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="service-duration">Length (minutes)</Label>
          <Input id="service-duration" type="text" inputMode="numeric" pattern="[0-9]*" value={duration} onChange={(e) => setDuration(e.currentTarget.value)} className="tabular" {...a11y("duration")} />
          <div className="flex flex-wrap gap-1.5" aria-label="Common lengths">
            {LENGTHS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDuration(String(m))}
                aria-pressed={durationNum === m}
                className={cn(
                  "h-12 rounded-full border px-3 text-sm font-medium tabular outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-8",
                  durationNum === m ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong hover:bg-accent",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <FieldError id="service-duration-error" message={errors.duration} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="service-price">Fee ({currency})</Label>
          <Input id="service-price" type="text" inputMode="decimal" value={price} placeholder="0.00" onChange={(e) => setPrice(e.currentTarget.value)} className="tabular" {...a11y("price")} />
          <FieldError id="service-price-error" message={errors.price} />
        </div>
      </div>

      <fieldset aria-describedby={errors.types ? "service-types-error" : undefined}>
        <legend className="mb-2 text-sm font-medium">How patients can have this visit</legend>
        <div className="grid gap-2 min-[360px]:grid-cols-2">
          {(["in_person", "online"] as const).map((type) => {
            const Icon = type === "online" ? Video : Building2;
            return (
              <label
                key={type}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                  types.includes(type) ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
                )}
              >
                <input
                  id={`service-type-${type}`}
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={types.includes(type)}
                  onChange={(e) => { const checked = e.currentTarget.checked; setTypes((t) => toggle(t, type, checked)); }}
                />
                <Icon className="size-5 shrink-0 text-brand" aria-hidden />
                <span className="font-medium">{type === "online" ? "Video visit" : `${VISIT_LABEL[type]} at the clinic`}</span>
              </label>
            );
          })}
        </div>
        <FieldError id="service-types-error" message={errors.types} />
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">Doctors who offer it</legend>
        <p className="mb-2 text-sm text-muted-foreground">Only ticked doctors can be booked for this service. A doctor always keeps at least one service.</p>
        {doctors.length ? (
          <ul className="space-y-2">
            {doctors.map((doctor) => {
              const on = doctorIds.includes(doctor.id);
              return (
                <li key={doctor.id}>
                  <label
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      on ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
                    )}
                  >
                    <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={on} onChange={(e) => { const checked = e.currentTarget.checked; setDoctorIds((ids) => toggle(ids, doctor.id, checked)); }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium break-words">{doctor.name}</span>
                      {doctor.offersAll && <span className="block text-xs text-muted-foreground">Offers every service now</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">No doctors at this clinic yet. You can assign them later.</p>
        )}
      </fieldset>

      <FormMessage id="service-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {service ? "Save service" : "Add service"}
        </Button>
      </div>
    </form>
  );
}
