// Sri Lankan identity helpers shared by registration, recovery and profile forms (client + server).

/** Normalise a Sri Lankan mobile number to +94XXXXXXXXX; other formats are returned trimmed. */
export function normaliseMobile(input: string): string {
  const compact = input.replace(/[\s()-]/g, "");
  if (/^0\d{9}$/.test(compact)) return `+94${compact.slice(1)}`;
  if (/^94\d{9}$/.test(compact)) return `+${compact}`;
  return compact;
}

/** A plausible mobile number: Sri Lankan (0XX / +94) or any international number. */
export function isValidMobile(input: string): boolean {
  const value = normaliseMobile(input);
  return /^\+94\d{9}$/.test(value) || /^\+\d{8,15}$/.test(value);
}

/** Sri Lankan NIC: old format 9 digits + V/X, or new 12-digit format. */
export function isValidNic(input: string): boolean {
  return /^\d{9}[VvXx]$|^\d{12}$/.test(input.trim());
}

export const normaliseNic = (input: string) => input.trim().toUpperCase();

export const isValidEmail = (input: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
