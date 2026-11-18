// Readable device names for the "active sessions" list. A best-effort guess from the user-agent
// string — good enough for "Chrome on Windows", not for security decisions.

export type DeviceInfo = { browser: string; os: string; mobile: boolean };

export function describeDevice(userAgent: string | undefined | null): DeviceInfo {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : /PostmanRuntime/.test(ua)
              ? "Postman"
              : /curl\//.test(ua)
                ? "Command line"
                : "Unknown browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Unknown system";
  return { browser, os, mobile: /Mobi|Android|iPhone|iPad/.test(ua) };
}
