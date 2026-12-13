import { useEffect, useState, type ReactNode } from "react";
import { isRequired, missingFields, type FieldDef } from "../../../shared/gear";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Values = Record<string, string | undefined>;

/** Callers resolve per-family placeholders with fieldsFor(); anything left is shown as is. */
const placeholderText = (f: FieldDef) => (typeof f.placeholder === "string" ? f.placeholder : undefined);

/**
 * A dialog that edits any record described by a FieldDef list, grouped under the fields' group
 * names. My gear uses it for instruments and for the rig; a new field is a FieldDef, not new markup.
 */
export function FieldsDialog<V extends Values>({
  open,
  title,
  description,
  fields,
  initial,
  isNew,
  options,
  hidden,
  validate,
  onSave,
  onClose,
  extra,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  fields: FieldDef<Extract<keyof V, string>>[];
  initial: V;
  isNew: boolean;
  /** Choices for select fields, by field key. */
  options?: Partial<Record<keyof V, { value: string; label: string }[]>>;
  /** Fields to hide for the current values (e.g. "Describe the controls" unless Other is picked). */
  hidden?: (values: V) => (keyof V)[];
  /** Extra checks beyond the fields' required rules. */
  validate?: (values: V) => string[];
  onSave: (values: V) => void | Promise<void>;
  onClose: () => void;
  /** Extra buttons in the footer, e.g. Remove. */
  extra?: ReactNode;
}) {
  const [values, setValues] = useState<V>(initial);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Start from `initial` each time the dialog opens; later renders keep the user's edits.
  useEffect(() => {
    if (open) {
      setValues(initial);
      setTried(false);
      setSaveError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const errors = [...missingFields(fields, values as Partial<Record<string, string>>, isNew), ...(validate?.(values) ?? [])];
  const hide = new Set(hidden?.(values) ?? []);
  const shown = fields.filter((f) => !hide.has(f.key));
  const groups = [...new Set(shown.map((f) => f.group))];
  const required = (f: FieldDef) => isRequired(f, values as Partial<Record<string, string>>, isNew);
  const set = (key: keyof V, v: string) => setValues((cur) => ({ ...cur, [key]: v }));

  async function submit() {
    setTried(true);
    if (errors.length) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(values);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="tj-dialog sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          className="tj-dialog-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            // The dialog renders in a portal, but React still bubbles submit to any form around it.
            e.stopPropagation();
            void submit();
          }}
        >
          <div className="tj-dialog-body">
            {groups.map((group) => (
              <fieldset key={group} className="tj-fieldset">
                <legend className="tj-fieldset-title">{group}</legend>
                {shown.filter((f) => f.group === group).map((f) => {
                  const id = `tj-f-${f.key}`;
                  const value = values[f.key] ?? "";
                  const missing = tried && required(f) && !value.trim();
                  const common = { id, className: "tj-field", value, "aria-invalid": missing || undefined, onChange: (e: { target: { value: string } }) => set(f.key, e.target.value) };
                  return (
                    <div key={f.key} className="tj-label" data-required={required(f) || undefined}>
                      <label htmlFor={id}>
                        {f.label}
                        {required(f) ? <span className="tj-req" aria-hidden="true"> *</span> : <span className="tj-optional"> optional</span>}
                      </label>
                      {f.kind === "select" ? (
                        <select {...common}>
                          {(options?.[f.key] ?? []).map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      ) : f.kind === "textarea" ? (
                        <textarea {...common} rows={2} placeholder={placeholderText(f)} />
                      ) : (
                        <input {...common} placeholder={placeholderText(f)} />
                      )}
                      {f.hint && <span className="tj-field-hint">{f.hint}</span>}
                    </div>
                  );
                })}
              </fieldset>
            ))}
          </div>
          {((tried && errors.length > 0) || saveError) && (
            <ul role="alert" className="tj-error tj-dialog-errors">
              {(tried ? errors : []).map((e) => <li key={e}>{e}</li>)}
              {saveError && <li>{saveError}</li>}
            </ul>
          )}
          <div className="tj-dialog-foot">
            {extra}
            <span className="tj-dialog-spacer" />
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" data-primary="" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
