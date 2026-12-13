"use client";

/**
 * A <select> that re-runs its form as soon as the value changes (used for sort order, where a single
 * choice gives fast results). Without JavaScript it still belongs to the form and is sent with "Show results".
 */
export function AutoSubmitSelect({
  id,
  name,
  form,
  defaultValue,
  options,
  className = "field",
}: {
  id: string;
  name: string;
  form: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      id={id}
      name={name}
      form={form}
      defaultValue={defaultValue}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={className}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
