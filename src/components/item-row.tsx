"use client";

import { type ReactNode, useEffect, useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { centsToInput, parseCents } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Formats amounts the way the server returns them ("800" -> "800.00") so saved rows aren't dirty. */
function normalize(fields: FieldDef[], values: Record<string, string>) {
  const out = { ...values };
  for (const f of fields) {
    if (f.kind === "amount") {
      const c = parseCents(out[f.name] ?? "");
      if (c !== null) out[f.name] = centsToInput(c);
    } else if (f.kind !== "select" && f.kind !== "month") {
      out[f.name] = (out[f.name] ?? "").trim();
    }
  }
  return out;
}

export type FieldDef = {
  name: string;
  label: string;
  kind?: "text" | "amount" | "select" | "month";
  suffix?: string;
  options?: { value: string; label: string }[];
  className?: string;
};

export type SaveResult =
  { ok: true; warning?: string } | { ok: false; errors: Record<string, string> };

/**
 * One editable row (or the "add" form when `mode="add"`). Reports draft values upward so
 * summaries can update while typing; persists on Save.
 */
export function ItemRow(props: {
  fields: FieldDef[];
  initial: Record<string, string>;
  mode: "edit" | "add";
  onSave: (values: Record<string, string>) => Promise<SaveResult>;
  onDraftChange?: (values: Record<string, string> | null) => void;
  liveWarning?: (values: Record<string, string>) => string | undefined;
  leading?: ReactNode;
  trailing?: ReactNode;
  addLabel?: string;
}) {
  const uid = useId();
  const [values, setValues] = useState(props.initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [warning, setWarning] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const dirty = props.fields.some((f) => values[f.name] !== props.initial[f.name]);
  const { onDraftChange } = props;

  useEffect(() => {
    onDraftChange?.(dirty ? values : null);
  }, [values, dirty, onDraftChange]);

  function update(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      const { [name]: _removed, ...rest } = e;
      void _removed;
      return rest;
    });
  }

  function save() {
    startTransition(async () => {
      const result = await props.onSave(values);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      setErrors({});
      setWarning(result.warning);
      if (props.mode === "add") setValues(props.initial);
      else setValues(normalize(props.fields, values));
    });
  }

  const shownWarning = props.liveWarning ? props.liveWarning(values) : warning;

  return (
    <form
      className="flex flex-col gap-1 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        {props.leading}
        {props.fields.map((f) => {
          const id = `${uid}-${f.name}`;
          const errorId = `${id}-error`;
          const common = {
            id,
            name: f.name,
            "aria-invalid": errors[f.name] ? true : undefined,
            "aria-describedby": errors[f.name] ? errorId : undefined,
          };
          return (
            <div key={f.name} className={cn("flex flex-col gap-1", f.className ?? "w-36")}>
              <label htmlFor={id} className="text-xs text-muted-foreground">
                {f.label}
              </label>
              {f.kind === "select" ? (
                <select
                  {...common}
                  value={values[f.name]}
                  onChange={(e) => update(f.name, e.target.value)}
                  className="h-8 rounded-md border bg-background px-2 text-sm"
                >
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="relative">
                  <Input
                    {...common}
                    type={f.kind === "month" ? "month" : "text"}
                    inputMode={f.kind === "amount" ? "decimal" : undefined}
                    value={values[f.name]}
                    onChange={(e) => update(f.name, e.target.value)}
                    className={cn(
                      f.kind === "amount" && "text-right tabular-nums",
                      f.suffix && "pr-7",
                    )}
                  />
                  {f.suffix && (
                    <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
                      {f.suffix}
                    </span>
                  )}
                </div>
              )}
              {errors[f.name] && (
                <span id={errorId} className="text-xs text-destructive">
                  {errors[f.name]}
                </span>
              )}
            </div>
          );
        })}
        <div className="flex items-center gap-1">
          {props.mode === "add" ? (
            <Button type="submit" size="sm" disabled={pending}>
              {props.addLabel ?? "Add"}
            </Button>
          ) : (
            dirty && (
              <>
                <Button type="submit" size="sm" disabled={pending}>
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setValues(props.initial)}
                >
                  Undo
                </Button>
              </>
            )
          )}
          {props.trailing}
        </div>
      </div>
      {errors.form && <p className="text-xs text-destructive">{errors.form}</p>}
      {shownWarning && (
        <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
          ⚠ {shownWarning}
        </p>
      )}
    </form>
  );
}
