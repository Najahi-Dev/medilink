import { CalendarClock, MapPin, Stethoscope, User, Video, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Doctor, VisitType } from "@/lib/clinic-data";
import { formatLongDate, formatMinutes, formatMoney } from "@/lib/format";
import type { PatientDetails } from "./step-details";

export function StepReview({
  doctor,
  visitType,
  date,
  slot,
  patient,
  onEdit,
}: {
  doctor: Doctor;
  visitType: VisitType;
  date: Date;
  slot: number;
  patient: PatientDetails;
  onEdit: (step: 1 | 2) => void;
}) {
  const video = visitType === "video";
  const rows = [
    { icon: Stethoscope, label: "Doctor", value: `${doctor.name} · ${doctor.specialty}` },
    {
      icon: CalendarClock,
      label: "Date & time",
      value: `${formatLongDate(date)}, ${formatMinutes(slot)}`,
      edit: 1 as const,
    },
    video
      ? { icon: Video, label: "Where", value: "Video call - we’ll text you the link", edit: 1 as const }
      : { icon: MapPin, label: "Where", value: `${doctor.clinic.name}, ${doctor.clinic.address}`, edit: 1 as const },
    {
      icon: User,
      label: "Patient",
      value: [patient.name, patient.phone, patient.reason].filter(Boolean).join(" · "),
      edit: 2 as const,
    },
  ];

  return (
    <div className="space-y-6">
      <ul className="divide-y rounded-2xl border bg-card px-4 sm:px-5">
        {rows.map(({ icon: Icon, label, value, edit }) => (
          <li key={label} className="flex gap-3 py-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="tabular mt-0.5 font-medium break-words">{value}</p>
            </div>
            {edit && (
              <Button variant="link" className="-my-2 h-12 shrink-0 px-2" onClick={() => onEdit(edit)}>
                Edit<span className="sr-only"> {label.toLowerCase()}</span>
              </Button>
            )}
          </li>
        ))}
        <li className="flex items-center gap-3 py-4">
          <Wallet className="size-5 shrink-0 text-brand" aria-hidden />
          <p className="flex-1 text-sm text-muted-foreground">Consultation fee</p>
          <p className="tabular text-lg font-semibold">
            {formatMoney(video ? doctor.videoFee : doctor.fee)}
          </p>
        </li>
      </ul>
      <p className="max-w-[65ch] text-sm text-muted-foreground">
        Pay at the clinic or after your video call. If you have insurance, your co-pay is confirmed at
        check-in. You can cancel or reschedule for free up to 24 hours before.
      </p>
    </div>
  );
}
