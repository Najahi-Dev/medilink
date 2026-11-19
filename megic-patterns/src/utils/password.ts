export const passwordRules = [
{ id: 'length', label: 'At least 10 characters', test: (p: string) => p.length >= 10 },
{ id: 'upper', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
{ id: 'lower', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
{ id: 'number', label: 'One number', test: (p: string) => /\d/.test(p) },
{ id: 'symbol', label: 'One symbol, e.g. ! @ # $', test: (p: string) => /[^A-Za-z0-9]/.test(p) }];


export function evaluatePassword(password: string) {
  return passwordRules.map((r) => ({ label: r.label, met: r.test(password) }));
}