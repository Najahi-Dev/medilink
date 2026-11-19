"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Camera QR reader for staff screens (reception desk, doctor). Uses the browser's built-in
// BarcodeDetector where it exists (Android, macOS, ChromeOS) and otherwise jsQR, loaded only when the
// camera opens (Windows Chrome / Edge, Safari, Firefox).

type Detected = { rawValue: string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<Detected[]> };
type DetectorCtor = new (options: { formats: string[] }) => Detector;

function detectorCtor(): DetectorCtor | null {
  return typeof window !== "undefined" && "BarcodeDetector" in window ? ((window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector) : null;
}

type Reader = (video: HTMLVideoElement) => Promise<string | null>;

/** A function that reads one QR from the current video frame: native detector first, else jsQR. */
async function createReader(): Promise<Reader> {
  const Ctor = detectorCtor();
  if (Ctor) {
    try {
      const detector = new Ctor({ formats: ["qr_code"] });
      return async (video) => (await detector.detect(video)).find((f) => f.rawValue)?.rawValue ?? null;
    } catch {
      // Some builds expose the API but not the qr_code format; fall through to jsQR.
    }
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  return async (video) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    // Downscale big camera frames: faster, and QR codes stay readable.
    const scale = Math.min(1, 720 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" })?.data || null;
  };
}

type Problem = "denied" | "no-camera" | "failed";

const PROBLEM_COPY: Record<Problem, string> = {
  denied: "Camera access is turned off for this site. Allow the camera in your browser's site settings, then try again.",
  "no-camera": "We couldn't find a camera on this device. Use a desk scanner or type the booking reference.",
  failed: "The camera couldn't start. Close other apps using it, then try again.",
};

/** "Scan with camera" button + sheet. Calls onCode with the raw QR text when a code is read. */
export function CameraScanButton({ onCode, isValid }: { onCode: (raw: string) => void; isValid: (raw: string) => boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Camera className="size-5" aria-hidden />
        Scan with camera
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scan with camera</DialogTitle>
          <DialogDescription>Hold the appointment QR inside the frame. It opens as soon as it&apos;s read.</DialogDescription>
        </DialogHeader>
        {open && (
          <CameraView
            isValid={isValid}
            onCode={(raw) => {
              setOpen(false);
              onCode(raw);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CameraView({ onCode, isValid }: { onCode: (raw: string) => void; isValid: (raw: string) => boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notOurs, setNotOurs] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Keep the latest callbacks without restarting the camera when the parent re-renders.
  const handlers = useRef({ onCode, isValid });
  useEffect(() => {
    handlers.current = { onCode, isValid };
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const fail = (p: Problem) => {
      if (!stopped) setProblem(p);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return fail("no-camera");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch (err) {
        const name = (err as DOMException)?.name;
        return fail(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "no-camera" : "failed");
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        return fail("failed");
      }
      if (stopped) return;
      let read: Reader;
      try {
        read = await createReader();
      } catch {
        return fail("failed");
      }
      if (stopped) return;
      setReady(true);
      const tick = async () => {
        if (stopped) return;
        try {
          const raw = await read(video);
          if (raw && !stopped) {
            if (handlers.current.isValid(raw)) {
              stopped = true;
              navigator.vibrate?.(40);
              return handlers.current.onCode(raw);
            }
            setNotOurs(true);
          }
        } catch {
          // A frame that can't be read yet (camera warming up); keep trying.
        }
        timer = setTimeout(tick, 250);
      };
      tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [attempt]);

  if (problem) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface-subtle p-6 text-center">
        <CameraOff className="size-8 text-muted-foreground" aria-hidden />
        <p className="max-w-[45ch] text-sm text-muted-foreground">{PROBLEM_COPY[problem]}</p>
        {problem !== "no-camera" && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setProblem(null);
              setReady(false);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-xl bg-muted">
        <video ref={videoRef} muted playsInline aria-label="Camera preview" className="size-full object-cover" />
        {/* Framing guide */}
        <span aria-hidden className="pointer-events-none absolute inset-[15%] rounded-2xl border-2 border-brand shadow-[0_0_0_9999px_rgb(15_23_42/0.35)]" />
        {!ready && (
          <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            Starting camera…
          </span>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-center text-sm text-muted-foreground">
        {notOurs ? "That QR isn't a MediLink booking. Try the code on the appointment page or invoice." : ready ? "Looking for a QR code…" : ""}
      </p>
    </div>
  );
}
