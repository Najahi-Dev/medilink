"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { UserAvatar } from "@/components/account/user-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { avatarUrl } from "@/lib/avatar";

// Profile photo (every role). The picture never leaves the device at full size: the browser crops it
// to the centre square and shrinks it to 256 px before upload, so it's quick on a slow connection
// and small enough to keep in the database. The server checks the type and size again.

const SIZE = 256;
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp";

/** Centre-crop to a square and resize to SIZE px; WebP where supported, else JPEG. */
async function toSquareDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}

export function AvatarUpload({ initials, version }: { initials: string; version: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(avatarUrl(version));
  const [pending, setPending] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!ACCEPT.split(",").includes(file.type)) return setError("Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_SOURCE_BYTES) return setError("That photo is over 15 MB. Choose a smaller one.");
    setPending("upload");
    try {
      let image: string;
      try {
        image = await toSquareDataUrl(file);
      } catch {
        throw new Error("We couldn't read that photo. Try a JPG or PNG.");
      }
      await apiFetch("/api/v1/auth/avatar", { method: "PUT", json: { image } });
      setPreview(image);
      toast.success("Profile photo updated");
      router.refresh(); // the top bar picks up the new photo
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "We couldn't save your photo. Please try again.");
    } finally {
      setPending(null);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setError(null);
    setPending("remove");
    try {
      await apiFetch("/api/v1/auth/avatar", { method: "DELETE" });
      setPreview(null);
      toast.success("Profile photo removed");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't remove your photo. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        <UserAvatar src={preview} initials={initials} size="lg" className="border-2 border-border" />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="max-w-[45ch] text-sm text-muted-foreground">
            A clear photo of your face helps colleagues and patients recognise you. JPG, PNG or WebP; we crop it to a square.
          </p>
          <div className="flex flex-wrap gap-2">
            {/* A real file input inside a label: keyboard and screen readers work without extra code. */}
            <label
              className={cn(
                buttonVariants({ variant: "outline" }),
                "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                pending && "pointer-events-none opacity-60",
              )}
            >
              <input
                ref={input}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                disabled={pending !== null}
                onChange={(e) => choose(e.currentTarget.files?.[0])}
                aria-describedby={error ? "avatar-error" : undefined}
              />
              {pending === "upload" ? <Loader size="sm" label="Uploading" className="text-current" /> : <ImageUp aria-hidden />}
              {pending === "upload" ? "Uploading…" : preview ? "Change photo" : "Upload photo"}
            </label>
            {preview && (
              <Button type="button" variant="ghost" onClick={remove} disabled={pending !== null}>
                {pending === "remove" ? <Loader size="sm" label="Removing" className="text-current" /> : <Trash2 aria-hidden />}
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <div aria-live="polite">
        {error && (
          <p id="avatar-error" className="flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
