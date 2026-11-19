"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode, Search } from "lucide-react";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CameraScanButton } from "./camera-scanner";

// Find an appointment by its QR (staff). A USB / Bluetooth desk scanner "types" the QR link and
// presses Enter into this box; staff can also type the 8-character booking reference, or read the
// QR with the device camera ("Scan with camera").

/** The scan code or booking reference inside a scanned link or typed text, or null. */
export function scanCodeOf(input: string) {
  const s = input.trim();
  const fromUrl = s.match(/\/scan\/([A-Za-z0-9]{6,20})/);
  if (fromUrl) return fromUrl[1].toUpperCase();
  const bare = s.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,20}$/.test(bare) ? bare : null;
}

export function ScanLookup({ base, autoFocus = false, compact = false }: { base: string; autoFocus?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanCodeOf(value);
    if (!code) {
      setError("Scan the appointment QR, or type the 8-character booking reference (e.g. A9298DF4).");
      return document.getElementById("scan-input")?.focus();
    }
    setError(null);
    router.push(`${base}/scan/${code}`);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1 basis-60 space-y-1.5">
        <Label htmlFor="scan-input" className="flex items-center gap-2">
          <QrCode className="size-4 text-brand" aria-hidden />
          {compact ? "Scan a booking" : "Scan the appointment QR or type the booking reference"}
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="scan-input"
            value={value}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => setValue(e.currentTarget.value)}
            placeholder="Scan now, or type A9298DF4"
            className="pl-11 font-mono"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "scan-error" : undefined}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="outline">
          Open booking
        </Button>
        <CameraScanButton isValid={(raw) => scanCodeOf(raw) !== null} onCode={(raw) => router.push(`${base}/scan/${scanCodeOf(raw)}`)} />
      </div>
      <div className="basis-full">
        <FieldError id="scan-error" message={error} />
      </div>
    </form>
  );
}
