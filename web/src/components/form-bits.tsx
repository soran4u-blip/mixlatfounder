import type { Bilingual } from "@/lib/taxonomy";
import type { Locale } from "@/lib/i18n";

/** Hidden trap field for bots (see honeypot() in actions.ts). */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Company website <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function Field({
  label, name, id = name, type = "text", required, defaultValue, placeholder, hint, autoComplete, dir,
}: {
  label: string; name: string; id?: string; type?: string; required?: boolean; defaultValue?: string | number | null;
  placeholder?: string; hint?: string; autoComplete?: string; dir?: "ltr" | "rtl";
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-coral-text"> *</span>}</label>
      <input
        id={id} name={name} type={type} required={required} defaultValue={defaultValue ?? undefined}
        placeholder={placeholder} autoComplete={autoComplete} dir={dir} className="field"
      />
      {hint && <p className="mt-xs text-label-md text-on-surface-subtle">{hint}</p>}
    </div>
  );
}

export function TextArea({
  label, name, id = name, required, defaultValue, rows = 4, dir,
}: { label: string; name: string; id?: string; required?: boolean; defaultValue?: string | null; rows?: number; dir?: "ltr" | "rtl" }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-coral-text"> *</span>}</label>
      <textarea id={id} name={name} required={required} rows={rows} defaultValue={defaultValue ?? undefined} dir={dir} className="field" />
    </div>
  );
}

export function Select({
  label, name, id = name, options, lang, required, defaultValue, includeEmpty, emptyLabel,
}: {
  label: string; name: string; id?: string; options: Record<string, Bilingual>; lang: Locale; required?: boolean;
  defaultValue?: string | null; includeEmpty?: boolean; emptyLabel?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-coral-text"> *</span>}</label>
      <select id={id} name={name} required={required} defaultValue={defaultValue ?? ""} className="field">
        {includeEmpty && <option value="">{emptyLabel ?? "—"}</option>}
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>{v[lang]}</option>
        ))}
      </select>
    </div>
  );
}

export function Checkbox({ label, name, defaultChecked, required }: { label: string; name: string; defaultChecked?: boolean; required?: boolean }) {
  return (
    <label className="flex items-start gap-sm text-body-md text-on-surface-muted">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} required={required} className="mt-0.5 size-5 shrink-0 accent-deep-teal" />
      <span>{label}{required && <span className="text-coral-text"> *</span>}</span>
    </label>
  );
}
