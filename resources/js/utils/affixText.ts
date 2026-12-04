/**
 * How a plaintext value and its unit text join into one line (#260):
 * DXFieldAffixGroup's text ("120 minutes", "£120") and DXCurrencyInput's
 * plaintext amount ("£12.50") both go through here, so the two never
 * disagree. Internal: not exported from the package.
 */

/**
 * A leading unit that is a prefix symbol: it ends in a Unicode symbol
 * (`\p{S}`: currency signs, `~`, `+`, `<`, `>`) or in `#` or `@`, which
 * Unicode calls punctuation but read as prefixes. Everything else (a word,
 * a code, a word with punctuation: "approx.", "No.", "Tel:", "CHF") is
 * spaced from the value, as it always was.
 */
const PREFIX_SYMBOL_END = /(?:\p{S}|[#@])$/u;

/** A currency sign, after which a negative amount's minus goes first. */
const CURRENCY_SIGN_END = /\p{Sc}$/u;

export interface PrependOptions {
    /** The value is a number's text: a minus sign may move before a
     *  currency sign ("-£5"). Never inferred from the text. */
    numeric?: boolean;
}

/**
 * The value with its leading unit. A prefix symbol sits against the value
 * ("£120", "~3", "#12", "@ada"); any other unit is spaced ("approx. 5",
 * "CHF 12.50", "kr 120"). The unit is trimmed first, so "CHF " and "CHF"
 * read alike. A NUMERIC negative after a currency sign puts the minus
 * first: "-£5.00", not "£-5.00". An empty value shows no unit at all.
 */
export function withPrependText(
    prepend: string | undefined,
    valueText: string,
    options: PrependOptions = {},
): string {
    if (valueText === "") return "";
    const unit = (prepend ?? "").trim();
    if (unit === "") return valueText;
    if (!PREFIX_SYMBOL_END.test(unit)) return `${unit} ${valueText}`;
    if (options.numeric === true && CURRENCY_SIGN_END.test(unit) && valueText.startsWith("-")) {
        return `-${unit}${valueText.slice(1)}`;
    }
    return `${unit}${valueText}`;
}

/**
 * The text with its trailing unit: a unit starting with "%" sits against
 * its number ("20%", "20% of takings"), any other is spaced ("120
 * minutes"). Trimmed like the prepend; an empty text shows no unit.
 */
export function withAppendText(text: string, append: string | undefined): string {
    if (text === "") return "";
    const unit = (append ?? "").trim();
    if (unit === "") return text;
    return unit.startsWith("%") ? `${text}${unit}` : `${text} ${unit}`;
}

/**
 * HTML's "valid floating-point number" (with the exponent sign the spec
 * allows): the only text an `<input type="number">` holds.
 */
const VALID_FLOATING_POINT = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;

/**
 * A number field's value as its `<input type="number">` would show it: the
 * model's text when the input can hold it, else "" ("abc", NaN, Infinity,
 * " 5 " with its spaces: the input's value sanitisation empties all of
 * them). So a plaintext number never shows what the editable field cannot.
 */
export function numberInputText(value: unknown): string {
    if (value === null || value === undefined) return "";
    const text = String(value);
    return VALID_FLOATING_POINT.test(text) ? text : "";
}

/**
 * The attributes a consumer passed for a control (`inputProps`, or a
 * component's `$attrs`) that still mean something on the plaintext text
 * that replaces it. An ALLOW rule for global attributes, not a deny list of
 * input ones: `class`, `style`, `id`, `title`, `lang`, `dir`, `role`,
 * `hidden`, `inert`, `translate`, `tabindex`, and every `data-*` and ARIA
 * attribute (`aria-label`, `aria-describedby`, `aria-hidden`, or camelCase
 * `ariaLabel`). Everything else is a control's (`type`, `step`, `min`,
 * `max`, `placeholder`, `readonly`, `required`, `state`, `formatter`,
 * listeners…) and is dropped. Not `contenteditable`: the text must stay
 * static.
 */
const TEXT_ATTRIBUTES = new Set([
    "class",
    "style",
    "id",
    "title",
    "lang",
    "dir",
    "role",
    "hidden",
    "inert",
    "translate",
    "tabindex",
    "tabIndex",
]);

export function attrsForPlaintext(
    source: Record<string, unknown> | undefined,
): Record<string, unknown> {
    const forwarded: Record<string, unknown> = {};
    if (source === undefined || source === null) return forwarded;
    for (const key of Object.keys(source)) {
        if (
            TEXT_ATTRIBUTES.has(key) ||
            key.startsWith("data-") ||
            key.startsWith("aria-") ||
            /^aria[A-Z]/.test(key)
        ) {
            forwarded[key] = source[key];
        }
    }
    return forwarded;
}
