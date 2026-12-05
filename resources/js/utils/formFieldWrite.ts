import { toRaw } from "vue";
import type { UseFormReturn } from "../composables/useForm";
import { BLOCKED_SEGMENTS, getByPath, setByPath } from "./objectPath";

/**
 * What a form slot receives as `setField`: write any field of the form,
 * mark it touched and clear its validation error.
 */
export type SetFormField = (key: string, value: any) => void;

/** The raw rows of an array value, in order, or null for any other value. */
function rowIdentitiesOf(value: unknown): unknown[] | null {
    return Array.isArray(value) ? value.map((row) => toRaw(row)) : null;
}

/**
 * Write `value` to field `key` of `form`, mark the field touched and clear
 * its validation error (#233). This is the supported way for a slot to change
 * a field other than its own: the `model` a slot receives is a copy, so a
 * write through it never reaches the form.
 *
 * `key` is a top-level key of the form data, or a dot path into it
 * (`address.city`, `lines.0.price`). A key the data holds as written is
 * always set directly, so a literal dotted key keeps working. A key naming
 * the prototype (`__proto__`, `constructor`, `prototype`) is refused.
 *
 * When the value is an array whose rows differ from the field's current ones
 * (added, removed, replaced or reordered, by identity), every error under
 * `<key>.` is cleared too: a per-row error (`lines.3.price`) would otherwise
 * stay under whichever row now sits at its index. A NEW array holding the
 * same rows in the same order keeps its errors. The field's own array handed
 * back (changed in place first, then written) is taken as changed, because
 * there is no earlier state left to compare with. Unlike DXField's slot
 * `update`, which keeps the rows it last saw, this has no baseline: rows
 * changed in place and then passed as a COPY are not detected, so callers
 * should build the new array and pass it, not mutate first.
 *
 * A key the form data does not hold is added to it (and so to what the form
 * submits), including a key that exists only in DXForm's `context`.
 */
export function writeFormField(
    form: UseFormReturn<any>,
    key: string,
    value: any,
): void {
    const data = form.data as Record<string, any>;
    const usesPath =
        key.includes(".") && !Object.prototype.hasOwnProperty.call(data, key);
    if (key.split(".").some((segment) => BLOCKED_SEGMENTS.has(segment))) return;

    const previousValue = usesPath ? getByPath(data, key) : data[key];
    const previousRows = rowIdentitiesOf(previousValue);
    const nextRows = rowIdentitiesOf(value);
    const rowsMoved =
        nextRows !== null &&
        (previousRows === null ||
            toRaw(previousValue) === toRaw(value) ||
            previousRows.length !== nextRows.length ||
            nextRows.some((row, index) => row !== previousRows[index]));

    if (usesPath) {
        setByPath(data, key, value);
    } else {
        data[key] = value;
    }
    form.touched[key] = true;
    form.clearError(key);
    if (!rowsMoved) return;
    const prefix = `${key}.`;
    for (const errorKey of Object.keys(form.errors)) {
        if (errorKey.startsWith(prefix)) form.clearError(errorKey);
    }
}
