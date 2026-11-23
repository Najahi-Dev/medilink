"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";

// Crop a chosen photo to a square before upload: drag (mouse, touch or arrow keys) to position it,
// zoom with the slider, mouse wheel, pinch or +/- keys. The round guide shows what profile
// pictures show. Nothing here needs a library: the image is moved with a CSS transform and the
// final square is drawn onto a canvas at OUT px.

const VIEW = 272; // crop window, px (fits a 320 px phone inside the sheet)
const OUT = 256; // saved size, px
const MAX_ZOOM = 4;
const STEP = 12; // arrow-key move, px

type Img = { el: HTMLImageElement; w: number; h: number; url: string };
type View = { zoom: number; x: number; y: number };

const clampView = (img: Img, v: View): View => {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom));
  const scale = Math.max(VIEW / img.w, VIEW / img.h) * zoom;
  const minX = VIEW - img.w * scale;
  const minY = VIEW - img.h * scale;
  return { zoom, x: Math.min(0, Math.max(minX, v.x)), y: Math.min(0, Math.max(minY, v.y)) };
};
const centred = (img: Img, zoom = 1): View => {
  const scale = Math.max(VIEW / img.w, VIEW / img.h) * zoom;
  return { zoom, x: (VIEW - img.w * scale) / 2, y: (VIEW - img.h * scale) / 2 };
};

export function PhotoCropper({
  file,
  onCancel,
  onSave,
}: {
  file: File | null;
  onCancel: () => void;
  /** Receives the cropped OUT x OUT image as a data URL (WebP, or JPEG where WebP can't be made). */
  onSave: (dataUrl: string) => Promise<void>;
}) {
  const [img, setImg] = useState<Img | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number }[]>([]);
  const pinch = useRef<number | null>(null);

  // Load the chosen file. Cleans up its object URL when the file changes or the dialog closes.
  useEffect(() => {
    if (!file) return;
    let alive = true;
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      if (!alive) return;
      const loaded = { el, w: el.naturalWidth, h: el.naturalHeight, url };
      setImg(loaded);
      setFailed(false);
      setView(centred(loaded));
    };
    el.onerror = () => alive && setFailed(true);
    el.src = url;
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
      setImg(null);
    };
  }, [file]);

  const scale = img ? Math.max(VIEW / img.w, VIEW / img.h) * view.zoom : 1;

  /** Zoom keeping the point under (px, py) in the crop window still (centre by default). */
  const zoomTo = (zoom: number, px = VIEW / 2, py = VIEW / 2) => {
    if (!img) return;
    setView((v) => {
      const old = Math.max(VIEW / img.w, VIEW / img.h) * v.zoom;
      const next = Math.max(VIEW / img.w, VIEW / img.h) * Math.min(MAX_ZOOM, Math.max(1, zoom));
      const ix = (px - v.x) / old;
      const iy = (py - v.y) / old;
      return clampView(img, { zoom, x: px - ix * next, y: py - iy * next });
    });
  };
  const moveBy = (dx: number, dy: number) => img && setView((v) => clampView(img, { ...v, x: v.x + dx, y: v.y + dy }));

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = [...drag.current.filter((p) => p.id !== e.pointerId), { id: e.pointerId, x: e.clientX, y: e.clientY }];
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = drag.current.find((p) => p.id === e.pointerId);
    if (!prev) return;
    if (drag.current.length === 1) {
      moveBy(e.clientX - prev.x, e.clientY - prev.y);
    } else if (drag.current.length === 2) {
      // Pinch: zoom by the change in distance between the two fingers.
      const other = drag.current.find((p) => p.id !== e.pointerId)!;
      const dist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (pinch.current) zoomTo(view.zoom * (dist / pinch.current));
      pinch.current = dist;
    }
    drag.current = drag.current.map((p) => (p.id === e.pointerId ? { id: p.id, x: e.clientX, y: e.clientY } : p));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    drag.current = drag.current.filter((p) => p.id !== e.pointerId);
    if (drag.current.length < 2) pinch.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    zoomTo(view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - box.left, e.clientY - box.top);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => moveBy(STEP, 0),
      ArrowRight: () => moveBy(-STEP, 0),
      ArrowUp: () => moveBy(0, STEP),
      ArrowDown: () => moveBy(0, -STEP),
      "+": () => zoomTo(view.zoom + 0.2),
      "=": () => zoomTo(view.zoom + 0.2),
      "-": () => zoomTo(view.zoom - 0.2),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("We couldn't prepare your photo. Try another browser.");
      ctx.imageSmoothingQuality = "high";
      const side = VIEW / scale;
      ctx.drawImage(img.el, -view.x / scale, -view.y / scale, side, side, 0, 0, OUT, OUT);
      const webp = canvas.toDataURL("image/webp", 0.88);
      await onSave(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.88));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Crop your photo</DialogTitle>
          <DialogDescription>Drag to position your face inside the circle. Zoom to fill it.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          {failed ? (
            <p className="rounded-xl bg-status-canc-bg p-4 text-sm text-status-canc-fg">We couldn&apos;t open that photo. Try a JPG or PNG.</p>
          ) : (
            <div
              role="application"
              tabIndex={0}
              aria-label="Photo position. Drag, or use the arrow keys to move and plus or minus to zoom."
              aria-roledescription="crop area"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
              onKeyDown={onKeyDown}
              className="relative cursor-grab touch-none overflow-hidden rounded-xl bg-muted select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
              style={{ width: VIEW, height: VIEW }}
            >
              {img ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL being cropped, not a page image */}
                  <img
                    src={img.url}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left"
                    style={{ width: img.w, height: img.h, transform: `translate(${view.x}px, ${view.y}px) scale(${scale})` }}
                  />
                  {/* Round guide: everything outside the circle is dimmed. */}
                  <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgb(15_23_42/0.55)] ring-2 ring-white/90" />
                </>
              ) : (
                <span className="absolute inset-0 flex items-center justify-center">
                  <Loader size="md" label="Opening photo" />
                </span>
              )}
            </div>
          )}

          <div className="flex w-full max-w-[17rem] items-center gap-2">
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom out" onClick={() => zoomTo(view.zoom - 0.2)} disabled={!img || view.zoom <= 1}>
              <ZoomOut aria-hidden />
            </Button>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Zoom</span>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={view.zoom}
                onChange={(e) => zoomTo(Number(e.currentTarget.value))}
                disabled={!img}
                className="h-12 w-full cursor-pointer accent-[var(--primary)] pointer-fine:h-8"
              />
            </label>
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom in" onClick={() => zoomTo(view.zoom + 0.2)} disabled={!img || view.zoom >= MAX_ZOOM}>
              <ZoomIn aria-hidden />
            </Button>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => img && setView(centred(img))} disabled={!img || saving}>
            <RotateCcw aria-hidden />
            Reset
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={!img || saving}>
              {saving && <Loader size="sm" label="Saving" className="text-current" />}
              {saving ? "Saving…" : "Save photo"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
