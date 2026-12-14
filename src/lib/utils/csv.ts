/**
 * CSV helpers with RFC 4180 quoting and spreadsheet formula-injection
 * protection (OWASP "CSV injection"): any cell that a spreadsheet would treat
 * as a formula is prefixed with a single quote.
 */

const FORMULA_TRIGGERS = /^[=+\-@\t\r＝＋－＠]/;

export function sanitizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "number" || typeof value === "boolean" ? String(value) : String(value);
  // Plain numbers (including negatives) are safe and must stay numeric.
  const isPlainNumber = typeof value === "number" && Number.isFinite(value);
  if (!isPlainNumber && FORMULA_TRIGGERS.test(s)) s = `'${s}`;
  return s;
}

export function escapeCell(value: unknown): string {
  const s = sanitizeCell(value);
  return /[",\r\n]/.test(s) || s.startsWith(" ") || s.endsWith(" ") ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCell).join(",")];
  for (const row of rows) lines.push(row.map(escapeCell).join(","));
  // BOM so Excel opens UTF-8 (Hindi/Urdu text) correctly.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
