"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { gsap, useGSAP } from "@/lib/gsap";
import { Button } from "@/components/ui/button";

export function StackDemo() {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useGSAP(
    () => {
      gsap.from(".gsap-item", { y: 24, opacity: 0, stagger: 0.1, duration: 0.6 });
    },
    { scope: container },
  );

  return (
    <div ref={container} className="flex flex-col items-center gap-6">
      <h1 className="gsap-item text-3xl font-semibold tracking-tight">MediLink</h1>
      <p className="gsap-item text-muted-foreground">
        Tailwind · shadcn/ui · GSAP · Motion
      </p>
      <div className="gsap-item">
        <Button onClick={() => setVisible((v) => !v)}>Toggle card</Button>
      </div>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="rounded-lg border bg-card p-6 text-card-foreground"
          >
            Animated with Motion
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
