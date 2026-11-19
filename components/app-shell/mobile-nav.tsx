"use client";

import { useEffect, useRef } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { Role } from "@/lib/types";
import { OPEN_MENU_EVENT } from "./nav-config";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

// Navigation drawer below `lg`. Native <dialog> gives focus trapping, Escape-to-close and
// focus return to the trigger for free.
export function MobileNav({ role }: { role: Role }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  // The bottom tab bar's "More" opens this drawer too.
  useEffect(() => {
    const open = () => {
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    window.addEventListener(OPEN_MENU_EVENT, open);
    return () => window.removeEventListener(OPEN_MENU_EVENT, open);
  }, []);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="-ml-2 lg:hidden"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu className="size-6" aria-hidden />
      </Button>
      <dialog
        ref={dialog}
        aria-label={`${ROLE_LABEL[role]} menu`}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-dvh w-[min(20rem,85vw)] max-w-none bg-card p-0 text-foreground shadow-lg backdrop:bg-foreground/30 lg:hidden"
      >
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-safe">
          <div className="flex h-16 items-center justify-between border-b px-4">
            <span className="font-heading text-lg font-bold">{ROLE_LABEL[role]}</span>
            <Button variant="ghost" size="icon" aria-label="Close menu" onClick={close} className="-mr-2">
              <X className="size-6" aria-hidden />
            </Button>
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto overscroll-contain p-3 pb-10 scrollbar-none [mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]">
            <NavLinks role={role} onNavigate={close} />
          </nav>
          <div className="border-t p-3">
            <SignOutButton signInPath={role === "patient" ? "/patient-login" : "/login"} />
          </div>
        </div>
      </dialog>
    </>
  );
}
