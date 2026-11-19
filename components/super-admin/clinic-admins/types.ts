// Shapes returned by GET /clinic-admins (screen S4).

export type ClinicRef = { id: string; name: string; code: string; isActive?: boolean };

export type ClinicAdminRow = {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  nic?: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string;
  createdAt: string;
  clinic: ClinicRef | null;
};

/** "+94771234567" → "•••• 4567" (UI rules §9: mask phone numbers in lists). */
export const maskPhone = (phone?: string) => (phone ? `•••• ${phone.slice(-4)}` : null);
