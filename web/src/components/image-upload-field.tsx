"use client";

import { useState } from "react";

const MAX = 5 * 1024 * 1024;

/**
 * Native image input with a persistent hint, an instant type/size check and a local preview,
 * so people see what they picked before uploading (GOV.UK / USWDS file-upload guidance).
 */
export function ImageUploadField({ id, label, hint, tooBig, notImage, error, required }: {
  id: string; label: string; hint: string; tooBig: string; notImage: string; error?: string | null; required?: boolean;
}) {
  const [msg, setMsg] = useState<string | null>(error ?? null);
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-coral-text"> *</span>}</label>
      <p id={`${id}-hint`} className="-mt-xs mb-xs text-label-md text-on-surface-subtle">{hint}</p>
      {msg && <p id={`${id}-error`} className="mb-xs text-label-lg text-error" role="alert">{msg}</p>}
      <div className="flex items-center gap-base">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, never optimised
          <img src={preview} alt="" className="size-16 shrink-0 rounded-md border border-outline bg-white object-contain" />
        )}
        <input
          id={id} name="image" type="file" accept="image/png,image/jpeg,image/webp" required={required}
          aria-describedby={msg ? `${id}-hint ${id}-error` : `${id}-hint`} aria-invalid={msg ? true : undefined}
          className={`field min-w-0 flex-1 py-sm ${msg ? "border-error" : ""}`}
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            const problem = !f ? null : !/^image\/(png|jpeg|webp)$/.test(f.type) ? notImage : f.size > MAX ? tooBig : null;
            e.currentTarget.setCustomValidity(problem ?? "");
            setMsg(problem);
            setPreview((old) => {
              if (old) URL.revokeObjectURL(old);
              return f && !problem ? URL.createObjectURL(f) : null;
            });
          }}
        />
      </div>
    </div>
  );
}
