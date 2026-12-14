import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, validateImage } from "@/services/uploads";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");

describe("safe file upload validation", () => {
  it("accepts real JPG, PNG and WebP files", () => {
    expect(validateImage(png, "image/png").ext).toBe("png");
    expect(validateImage(jpg, "image/jpeg").ext).toBe("jpg");
    expect(validateImage(webp, "image/webp").ext).toBe("webp");
  });
  it("rejects SVG, spoofed types, empty and oversized files", () => {
    const svg = new TextEncoder().encode("<svg onload=alert(1)>");
    expect(() => validateImage(svg, "image/svg+xml")).toThrow();
    expect(() => validateImage(svg, "image/png")).toThrow(/does not match/);
    expect(() => validateImage(jpg, "image/png")).toThrow(/does not match/);
    expect(() => validateImage(new Uint8Array(), "image/png")).toThrow(/empty/);
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(png);
    expect(() => validateImage(big, "image/png")).toThrow(/2 MB/);
  });
});
