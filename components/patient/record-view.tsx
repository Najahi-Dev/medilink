import { Pill } from "lucide-react";
import { formatDayIn } from "@/lib/format-zoned";
import type { VisitRecord } from "./types";

// What the doctor shared after a visit (PT-6): diagnosis, advice, medicines, follow-up.
export function RecordView({ record, timezone }: { record: VisitRecord; timezone: string }) {
  return (
    <div className="space-y-3">
      {record.diagnosis && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground">Diagnosis</h3>
          <p className="max-w-[65ch] whitespace-pre-line">{record.diagnosis}</p>
        </div>
      )}
      {record.notes && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground">Advice</h3>
          <p className="max-w-[65ch] whitespace-pre-line">{record.notes}</p>
        </div>
      )}
      {record.prescriptions.length > 0 && (
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Pill className="size-4" aria-hidden />
            Medicines
          </h3>
          <ul className="mt-1 divide-y rounded-xl border">
            {record.prescriptions.map((p, i) => (
              <li key={i} className="p-3">
                <p className="font-medium">{p.medicine}</p>
                <p className="text-sm text-muted-foreground">{[p.dosage, p.frequency, p.duration].filter(Boolean).join(" · ")}</p>
                {p.instructions && <p className="text-sm">{p.instructions}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {record.followUpAt && (
        <p className="text-sm">
          Follow-up suggested around <span className="font-medium tabular">{formatDayIn(record.followUpAt, timezone)}</span>.
        </p>
      )}
    </div>
  );
}

