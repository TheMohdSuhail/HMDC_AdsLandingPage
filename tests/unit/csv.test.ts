import { describe, expect, it } from "vitest";
import { escapeCell, sanitizeCell, toCsv } from "@/lib/utils/csv";

describe("CSV export safety (test 41)", () => {
  it("neutralises spreadsheet formulas", () => {
    for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd", "\r=1", "＝1"]) {
      expect(sanitizeCell(bad).startsWith("'")).toBe(true);
    }
    expect(sanitizeCell(-5)).toBe("-5");
    expect(sanitizeCell(12.5)).toBe("12.5");
    expect(sanitizeCell(null)).toBe("");
  });

  it("quotes commas, quotes and newlines", () => {
    expect(escapeCell('He said "hi", ok')).toBe('"He said ""hi"", ok"');
    expect(escapeCell("a\nb")).toBe('"a\nb"');
  });

  it("produces a BOM-prefixed CRLF document", () => {
    const csv = toCsv(["Name", "Clicks"], [["=evil()", 3], ["Herbal, Maza", 4]]);
    expect(csv.startsWith("﻿Name,Clicks\r\n")).toBe(true);
    expect(csv).toContain("'=evil(),3");
    expect(csv).toContain('"Herbal, Maza",4');
  });
});
