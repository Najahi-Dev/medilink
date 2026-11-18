import { StatusBadge } from "@/components/status-badge";
import type { AccountState } from "./types";

// Account state of a staff member: active, invited (hasn't signed in and set a password yet), inactive.
export function AccountStateBadge({ state }: { state: AccountState }) {
  if (state === "inactive") return <StatusBadge status="cancelled">Inactive</StatusBadge>;
  if (state === "invited") return <StatusBadge status="pending">Awaiting first sign-in</StatusBadge>;
  return <StatusBadge status="confirmed">Active</StatusBadge>;
}
