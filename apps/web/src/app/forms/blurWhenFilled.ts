import type { FocusEvent } from "react";
import type { FieldValues, Path, UseFormTrigger } from "react-hook-form";

/**
 * "Validate on blur first, then on change" (spec §6.4) — but only for a field the
 * person actually typed in. Validating an EMPTY, untouched field on blur flags an
 * error the instant someone clicks elsewhere (say, the "Demo accounts" summary), and
 * the error line shifts the layout out from under the pointer so the click is lost.
 * Required-ness is therefore reported on submit; once a field has content (or the
 * form was submitted once) it re-validates on every change.
 *
 * Use with `useForm({ mode: "onSubmit", reValidateMode: "onChange" })`:
 *   register("email", blurWhenFilled(trigger, "email"))
 */
export function blurWhenFilled<T extends FieldValues>(
  trigger: UseFormTrigger<T>,
  name: Path<T>,
) {
  return {
    onBlur: (
      event: FocusEvent<HTMLInputElement> | { target: { value?: unknown } },
    ) => {
      if (String(event.target.value ?? "") !== "") void trigger(name);
    },
  };
}
