import { Timestamp } from "firebase-admin/firestore";

/** Firestore Timestamp → ISO string (or null) for JSON responses. */
export function ts(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return null;
}

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function strOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}
