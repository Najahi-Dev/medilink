export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const isValidNic = (v: string) => /^(\d{9}[vVxX]|\d{12})$/.test(v.trim());

export const normalizeMobile = (v: string) => v.replace(/[\s-]/g, '').replace(/^\+94/, '0');

export const isValidMobile = (v: string) => /^07\d{8}$/.test(normalizeMobile(v));

export function maskEmail(email: string) {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  const middle = '•'.repeat(Math.max(3, user.length - 2));
  return `${user[0]}${middle}${user.length > 1 ? user[user.length - 1] : ''}@${domain}`;
}

export function maskMobile(mobile: string) {
  const n = normalizeMobile(mobile);
  return `${n.slice(0, 3)} ••• ${n.slice(-4)}`;
}

export function generatePatientId(existing: string[]) {
  let id = '';
  do {
    id = String(Math.floor(10000000 + Math.random() * 89999999));
  } while (existing.includes(id));
  return id;
}

export const formatPatientId = (id: string) => `${id.slice(0, 4)} ${id.slice(4)}`;

export const firstName = (name: string) => name.trim().split(' ')[0];