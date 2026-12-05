/**
 * Which field a validation-error key belongs to (#194).
 *
 * One pure function decides, so the error summary's rows, the tab a failed
 * submit selects and the field it scrolls to can never disagree. No Vue: the
 * caller injects visibility and label resolution, so DXForm can pass its own
 * `when`/`context`-aware predicates and a standalone summary can use the
 * defaults below.
 */
import { toRaw } from "vue";
import type { FieldDefinition, FormTab } from "../types";
import type { FailedRow, ValidationErrors } from "../composables/useForm";
import {
    isFieldVisible as isFieldVisibleFor,
    resolvePredicate,
} from "./formSchema";
import { getByPath } from "./objectPath";

/** One error key and where it belongs. */
export interface ErrorTarget {
    /** The key as the server sent it (`lines.0.price`). */
    errorKey: string;
    /**
     * Where to take the user for this error now. The same as `errorKey`,
     * except for a row error resolved with `failedRows`: the key at the
     * failed row's CURRENT index (`lines.1.price` once row 0 is removed),
     * or the owning field's key when that row is gone (removed, replaced, or
     * flagged by the field's `softDeleteKey`); DXForm then focuses the
     * field's container, not a row. Always set by `resolveErrorTargets`;
     * optional so targets built by hand still type.
     */
    focusKey?: string;
    /** The server's messages for that key, as sent. */
    messages: string[];
    /**
     * One display line per message: the message itself, or `"Label: message"`
     * when the message does not already say which field it is about (see
     * `resolveErrorTargets`).
     */
    lines: string[];
    /** The owning field's key, or `null` when no visible field owns it. */
    fieldKey: string | null;
    /** The tab holding the owning field, or `null` (flat form, or unowned). */
    tabKey: string | null;
    /**
     * A readable name for the key: "Price (line 1)", "Delivery date", or a
     * row's own name from the field's `rowLabel`.
     */
    label: string;
}

export interface ResolveErrorTargetsOptions {
    /** The form's field definitions. */
    fields?: FieldDefinition[];
    /**
     * The form's tabs. When given (non-empty), only fields listed in a
     * visible tab can own an error, as only those render. A tab key with no
     * field definition (consumer-rendered content) can still own its own key
     * and keys nested under it.
     */
    tabs?: FormTab[];
    /** Model for the default predicates and labels (form data + context). */
    model?: Record<string, any>;
    /** Field visibility. Default: `when` and `show` against `model`. */
    isFieldVisible?: (field: FieldDefinition) => boolean;
    /** Tab visibility. Default: the tab's `when` against `model`. */
    isTabVisible?: (tab: FormTab) => boolean;
    /**
     * A field's label. Default: its `label`, called with `labelModel` when it
     * is a function. `labelModel` is `model` for a form field and the ROW
     * (`model.lines[0]`) for a repeater sub-field, as DXRepeater renders it.
     * An empty result, or a label function that throws, falls back to the
     * humanised key, so a broken label can never hide an error.
     */
    resolveLabel?: (
        field: FieldDefinition,
        labelModel: Record<string, any>,
    ) => string | null | undefined;
    /**
     * The rows a failed submit's errors named, as captured then
     * (`SubmitFailure.failedRows`). Pass it when resolving that failure's
     * errors after the form may have changed (the error summary does), so a
     * row error keeps the name of the row that failed and points at where
     * that row is now. Leave it out for the form's live errors.
     */
    failedRows?: Record<string, FailedRow>;
}

interface Candidate {
    field: FieldDefinition;
    tabKey: string | null;
    /** Position for ordering: [tab index, position within the tab / form]. */
    rank: [number, number];
}

/** Sorts after every owned key. */
const UNOWNED_RANK = Number.MAX_SAFE_INTEGER;

const NUMERIC_SEGMENT = /^\d+$/;

/**
 * A message that names a raw key (`delivery_date`, `lines.0.price`) is not
 * readable on its own, so it keeps its label prefix. A sentence-ending full
 * stop or a decimal (`5.5`) is not a key.
 */
const RAW_KEY_IN_MESSAGE = /\w_\w|[A-Za-z0-9]\.[A-Za-z]|[A-Za-z]\.[0-9]/;

/**
 * `delivery_date` → "Delivery date"; `lines.0.price` → "Lines price (line 1)".
 * A trailing `id` word names the record, not the thing, so it is dropped
 * (`supplier_id`, `supplierId` → "Supplier"); an `id` word that is the whole
 * segment, or not at its end, reads "ID" (`id` → "ID"). Words that merely end
 * in "id" (`paid`, `valid`) are untouched.
 */
export function humaniseErrorKey(key: string): string {
    const words: string[] = [];
    const lineNumbers: number[] = [];
    for (const segment of key.split(".")) {
        if (NUMERIC_SEGMENT.test(segment)) {
            lineNumbers.push(Number(segment) + 1);
        } else {
            const segmentWords = segment
                .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                .split(/[_\-\s]+/)
                .filter((word) => word !== "")
                .map((word) => word.toLowerCase());
            if (segmentWords.length > 1 && segmentWords[segmentWords.length - 1] === "id") {
                segmentWords.pop();
            }
            words.push(...segmentWords.map((word) => (word === "id" ? "ID" : word)));
        }
    }
    let label = words.join(" ");
    label = label.charAt(0).toUpperCase() + label.slice(1);
    if (lineNumbers.length > 0) {
        label = `${label} (line ${lineNumbers.join(", ")})`.trim();
    }
    return label === "" ? key : label;
}

/** `*` matches exactly one dot segment; everything else matches literally. */
function patternMatches(pattern: string, errorKey: string): boolean {
    const patternSegments = pattern.split(".");
    const keySegments = errorKey.split(".");
    if (patternSegments.length !== keySegments.length) return false;
    return patternSegments.every(
        (segment, index) => segment === "*" || segment === keySegments[index],
    );
}

function isNestedUnder(errorKey: string, fieldKey: string): boolean {
    return errorKey.startsWith(`${fieldKey}.`);
}

function defaultLabel(
    field: FieldDefinition,
    model: Record<string, any>,
): string | null | undefined {
    return typeof field.label === "function" ? field.label(model) : field.label;
}

/**
 * The field's `rowLabel` for one row, or `null` when it has none, names
 * nothing (empty or not a string) or throws: the caller then falls back to
 * "<label> (line N)", so a broken row name can never hide an error.
 */
function rowLabelFor(
    field: FieldDefinition,
    row: Record<string, any>,
    index: number,
): string | null {
    if (typeof field.rowLabel !== "function") return null;
    let name: unknown;
    try {
        name = field.rowLabel(row, index);
    } catch {
        return null;
    }
    return typeof name === "string" && name.trim() !== "" ? name : null;
}

/**
 * Resolve every key in `errors` to its owning field, tab and label, with the
 * display line for each message. Rows come in tab order, then field order
 * (the order of `tab.fieldKeys`, or of `fields` in a flat form), then the
 * order the server sent the keys; keys no visible field owns come last.
 *
 * Ownership, first match wins: a field whose `errorKeys` pattern matches; a
 * field whose key equals the error key; the field with the longest key that
 * is a dot prefix of it (repeater rows, media maps). Hidden fields, and
 * fields on hidden tabs or on no tab of a tabbed form, never own a key; it
 * falls through to the next rule, or is unowned.
 *
 * Labels: the owning field's label; for `field.N.sub` the sub-field's label
 * (when the field defines `fields` and one has that key) or the field's own,
 * plus "(line N+1)" — unless the field's `rowLabel` names that row, when
 * the row's name is the whole label. With `failedRows`, a row key's label
 * reads the row as it was when the submit failed, and its `focusKey` and
 * line number follow that row to where it is now (see `ownedTarget`); for
 * any other nested key (a media map's
 * `image_media.<uuid>`) the field's label. An unowned key is humanised.
 *
 * Display lines: "Label: message", except that the label is left off when
 * the message already contains it (case-insensitive) — unless the message
 * contains a raw key (`_`, or a dot inside a word) or another row has the
 * same message text, when the label is what tells the rows apart.
 */
export function resolveErrorTargets(
    errors: ValidationErrors | null | undefined,
    options: ResolveErrorTargetsOptions = {},
): ErrorTarget[] {
    const fields = options.fields ?? [];
    const model = options.model ?? {};
    const isFieldVisible =
        options.isFieldVisible ??
        ((field: FieldDefinition) => isFieldVisibleFor(field, model));
    const isTabVisible =
        options.isTabVisible ??
        ((tab: FormTab) => resolvePredicate(tab.when, model, true));
    const resolveLabel = options.resolveLabel ?? defaultLabel;

    const labelFor = (
        field: FieldDefinition,
        labelModel: Record<string, any> = model,
    ): string => {
        let label: string | null | undefined;
        try {
            label = resolveLabel(field, labelModel);
        } catch {
            // A consumer's label function threw (a row missing a property
            // it reads): the error must still be listed, under its key.
            label = undefined;
        }
        return typeof label === "string" && label.trim() !== ""
            ? label
            : humaniseErrorKey(field.key);
    };

    // ——— which fields can own an error, in display order
    const candidates: Candidate[] = [];
    const tabs = options.tabs ?? [];
    if (tabs.length > 0) {
        const fieldByKey = new Map(fields.map((field) => [field.key, field]));
        const placed = new Set<string>();
        tabs.forEach((tab, tabIndex) => {
            if (!isTabVisible(tab)) return;
            tab.fieldKeys.forEach((key, position) => {
                if (placed.has(key)) return;
                const field = fieldByKey.get(key);
                // A key with no definition is consumer-rendered content: the
                // tab decides whether it shows.
                if (field && !isFieldVisible(field)) return;
                placed.add(key);
                candidates.push({
                    field: field ?? ({ key, type: "text" } as FieldDefinition),
                    tabKey: tab.key,
                    rank: [tabIndex, position],
                });
            });
        });
    } else {
        fields.forEach((field, index) => {
            if (!isFieldVisible(field)) return;
            candidates.push({ field, tabKey: null, rank: [0, index] });
        });
    }

    const ownerOf = (errorKey: string): Candidate | null => {
        const byPattern = candidates.find((candidate) =>
            (candidate.field.errorKeys ?? []).some((pattern) =>
                patternMatches(pattern, errorKey),
            ),
        );
        if (byPattern) return byPattern;
        const exact = candidates.find(
            (candidate) => candidate.field.key === errorKey,
        );
        if (exact) return exact;
        let longest: Candidate | null = null;
        for (const candidate of candidates) {
            if (
                isNestedUnder(errorKey, candidate.field.key) &&
                (!longest || candidate.field.key.length > longest.field.key.length)
            ) {
                longest = candidate;
            }
        }
        return longest;
    };

    /**
     * Where a failed row is now: its index in the field's live rows, found by
     * identity, or -1 when it is gone (removed, the rows were replaced, or
     * the row carries the field's `softDeleteKey` flag: DXRepeater keeps
     * such a row in the array, so it is submitted, but no longer renders it).
     */
    const currentIndexOf = (field: FieldDefinition, failedRow: FailedRow): number => {
        const liveRows = getByPath(model, field.key);
        if (!Array.isArray(liveRows)) return -1;
        const index = liveRows.findIndex((row) => toRaw(row) === failedRow.row);
        if (index < 0) return -1;
        // Read the flag through the LIVE row (a reactive proxy in a form),
        // not the raw `failedRow.row`, so a caller's computed re-resolves
        // when the row is flagged.
        const softDeleteKey = field.softDeleteKey;
        if (softDeleteKey && Boolean(liveRows[index]?.[softDeleteKey])) return -1;
        return index;
    };

    /**
     * A row's position among the rows the user SEES: its array index less
     * the rows above it that carry the field's `softDeleteKey` flag
     * (DXRepeater keeps those in the array and does not render them), so
     * "(line N)" matches the screen (#232). The array index itself when the
     * field has no `softDeleteKey`. DXRepeater's row slots count the same
     * way (`index`: "position among visible rows").
     */
    const visiblePositionOf = (
        field: FieldDefinition,
        index: number,
        rowsToCount?: ReadonlyArray<unknown>,
    ): number => {
        const softDeleteKey = field.softDeleteKey;
        if (!softDeleteKey) return index;
        const rows = rowsToCount ?? getByPath(model, field.key);
        if (!Array.isArray(rows)) return index;
        let hiddenAbove = 0;
        for (let above = 0; above < index && above < rows.length; above += 1) {
            const row = rows[above];
            // The same test as DXRepeater's `isSoftDeleted`.
            if (row && typeof row === "object" && Boolean(row[softDeleteKey])) {
                hiddenAbove += 1;
            }
        }
        return index - hiddenAbove;
    };

    /**
     * The label and focus key for an owned error key. For a row key
     * (`field.N.sub`) with a captured failed row, both follow that row: the
     * label is read from the row as it was when the submit failed, and the
     * focus key uses the row's current index, or is the field's key when the
     * row is gone. "(line N)" then counts the row's CURRENT position while it
     * exists (the line a click takes the user to), and the position it failed
     * at once it is gone; either way less the soft-deleted rows above it
     * (`visiblePositionOf`: the live rows for a present row, the rows as
     * they were at the failure, `failedRow.siblings`, for a gone one). `rowLabel(row, index)` is given that same
     * position, so a name built from the index agrees with the line form.
     * The focus key keeps the ARRAY index: it is a data path.
     */
    const ownedTarget = (
        errorKey: string,
        field: FieldDefinition,
    ): { label: string; focusKey: string } => {
        if (!isNestedUnder(errorKey, field.key)) {
            return { label: labelFor(field), focusKey: errorKey };
        }
        const [first, second, ...deeper] = errorKey
            .slice(field.key.length + 1)
            .split(".");
        if (!NUMERIC_SEGMENT.test(first)) {
            return { label: labelFor(field), focusKey: errorKey };
        }
        const failedIndex = Number(first);
        const subField =
            second !== undefined
                ? field.fields?.find((candidate) => candidate.key === second)
                : undefined;
        const failedRow = options.failedRows?.[`${field.key}.${first}`];

        let rowModel: Record<string, any>;
        let lineIndex = failedIndex;
        // The rows "(line N)" is counted among: the live ones, except for a
        // row that is gone, which keeps the line it FAILED on, counted among
        // the rows as they were then (a row above removed since must not
        // renumber it).
        let rowsToCount: ReadonlyArray<unknown> | undefined;
        let focusKey = errorKey;
        if (failedRow !== undefined) {
            rowModel = failedRow.snapshot;
            const currentIndex = currentIndexOf(field, failedRow);
            if (currentIndex >= 0) {
                lineIndex = currentIndex;
                const rest = second !== undefined ? [second, ...deeper] : [];
                focusKey = [field.key, String(currentIndex), ...rest].join(".");
            } else {
                focusKey = field.key;
                rowsToCount = failedRow.siblings;
            }
        } else {
            // DXRepeater renders a sub-field with the ROW as its model, so its
            // label resolves against the row here too.
            const row = getByPath(model, `${field.key}.${first}`);
            rowModel = row !== null && typeof row === "object" ? row : {};
        }
        const linePosition = visiblePositionOf(field, lineIndex, rowsToCount);
        const rowName = rowLabelFor(field, rowModel, linePosition);
        if (rowName !== null) return { label: rowName, focusKey };
        const base = subField ? labelFor(subField, rowModel) : labelFor(field);
        return { label: `${base} (line ${linePosition + 1})`, focusKey };
    };

    // ——— one target per error key with at least one message
    interface Pending {
        target: Omit<ErrorTarget, "lines">;
        rank: [number, number];
        order: number;
    }
    const pending: Pending[] = [];
    Object.entries(errors ?? {}).forEach(([errorKey, value], order) => {
        const messages = (Array.isArray(value) ? value : [value]).filter(
            (message): message is string =>
                typeof message === "string" && message !== "",
        );
        if (messages.length === 0) return;
        const owner = ownerOf(errorKey);
        const owned = owner ? ownedTarget(errorKey, owner.field) : null;
        pending.push({
            target: {
                errorKey,
                focusKey: owned ? owned.focusKey : errorKey,
                messages,
                fieldKey: owner ? owner.field.key : null,
                tabKey: owner ? owner.tabKey : null,
                label: owned ? owned.label : humaniseErrorKey(errorKey),
            },
            rank: owner ? owner.rank : [UNOWNED_RANK, UNOWNED_RANK],
            order,
        });
    });

    pending.sort(
        (left, right) =>
            left.rank[0] - right.rank[0] ||
            left.rank[1] - right.rank[1] ||
            left.order - right.order,
    );

    // ——— display lines, with the label prefix where it is needed
    const messageCounts = new Map<string, number>();
    for (const { target } of pending) {
        for (const message of target.messages) {
            messageCounts.set(message, (messageCounts.get(message) ?? 0) + 1);
        }
    }
    const needsLabel = (message: string, label: string): boolean =>
        (messageCounts.get(message) ?? 0) > 1 ||
        RAW_KEY_IN_MESSAGE.test(message) ||
        !message.toLowerCase().includes(label.toLowerCase());

    return pending.map(({ target }) => ({
        ...target,
        lines: target.messages.map((message) =>
            needsLabel(message, target.label)
                ? `${target.label}: ${message}`
                : message,
        ),
    }));
}
