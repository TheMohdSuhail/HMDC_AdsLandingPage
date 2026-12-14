"use client";

import { ImageUp, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/utils/api-client";

/** Uploads to Firebase Storage via /api/admin/uploads and returns the public URL. */
export function ImageUpload({
  label,
  value,
  onChange,
  kind,
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  kind: "doctor" | "logo" | "hero" | "product";
  hint?: string;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast("error", "Use a JPG, PNG or WebP image.");
    if (file.size > 2 * 1024 * 1024) return toast("error", "Images must be 2 MB or smaller.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("kind", kind);
      const r = await api<{ url: string }>("/api/admin/uploads", { method: "POST", body: fd });
      onChange(r.url);
      toast("success", "Image uploaded. Remember to save.");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-cream">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary uploaded asset
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageUp className="h-5 w-5 text-muted" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-botanical disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageUp className="h-3.5 w-3.5" />}
            {value ? "Replace" : "Upload"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted hover:text-red-700">
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label={label}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
