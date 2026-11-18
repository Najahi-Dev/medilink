// System settings (S8), as GET /settings/system returns them. The backend catalog
// (backend/config/systemSettings.js) owns labels, limits and help text; the screen renders it.

export type FieldType = "string" | "email" | "url" | "text" | "int" | "bool" | "select" | "secret";
export type Source = "database" | "environment" | "default";

export type SettingField = {
  key: string;
  tab: string;
  label: string;
  type: FieldType;
  help?: string;
  unit?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  required?: boolean;
  inputMode?: "tel" | "numeric" | "email" | "url" | "text";
  options?: { value: string; label: string }[];
  default: string | number | boolean;
  value: string | number | boolean;
  /** Secrets only: whether a value is stored (the value itself is never sent). */
  isSet?: boolean;
  source: Source;
  envName: string | null;
};

export type SettingsTab = { id: string; label: string; description: string; fields: SettingField[] };
