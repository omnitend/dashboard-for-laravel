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
 * The value with its leading unit. A single-token prefix symbol sits
 * against the value ("£120", "~3", "#12", "@ada", "±5"); any other unit is
 * spaced ("approx. 5", "CHF 12.50", "kr 120"), and so is a phrase that ends
 * in a symbol ("Temp ° 5", "Qty + 5"). The unit is trimmed first, so "CHF " and "CHF"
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
    // A phrase ("Temp °", "Qty +") is spaced even when it ends in a symbol;
    // only a single-token symbol prefix ("£", "R$", "±") joins.
    if (/\s/.test(unit) || !PREFIX_SYMBOL_END.test(unit)) return `${unit} ${valueText}`;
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
 * " 5 " with its spaces, "1e309" which overflows: the input's value
 * sanitisation empties all of them). So a plaintext number never shows what the editable field cannot.
 */
export function numberInputText(value: unknown): string {
    if (value === null || value === undefined) return "";
    const text = String(value);
    // "1e309" matches the grammar but overflows: the input shows nothing.
    return VALID_FLOATING_POINT.test(text) && Number.isFinite(Number(text)) ? text : "";
}

/**
 * The attributes a consumer passed for a control (`inputProps`, or a
 * component's `$attrs`) that still mean something on the static text that
 * replaces it. An ALLOW rule: the global attributes `class`, `style`, `id`,
 * `title`, `lang`, `dir`, `hidden`, `inert` and `translate`, every `data-*`
 * attribute, and every ARIA attribute EXCEPT the control-state ones below.
 * Dropped: everything a control has (`type`, `step`, `min`, `max`,
 * `placeholder`, `readonly`, `required`, `state`, `formatter`, listeners,
 * `contenteditable`), and `role` and `tabindex`, which would make the text a
 * focusable widget ("spinbutton") it is not. camelCase ARIA keys
 * (`ariaDescribedby`) are written as the attribute (`aria-describedby`), the
 * kebab-case key winning when both are given: left as camelCase, a server
 * render wrote a lowercased `ariadescribedby` attribute.
 */
const TEXT_ATTRIBUTES = new Set([
    "class",
    "style",
    "id",
    "title",
    "lang",
    "dir",
    "hidden",
    "inert",
    "translate",
]);

/** ARIA that describes a control's state, not text: dropped. */
const CONTROL_STATE_ARIA = new Set([
    "aria-valuenow",
    "aria-valuemin",
    "aria-valuemax",
    "aria-valuetext",
    "aria-required",
    "aria-readonly",
    "aria-invalid",
    "aria-autocomplete",
    "aria-placeholder",
    "aria-multiline",
    "aria-activedescendant",
    "aria-expanded",
    "aria-controls",
    "aria-haspopup",
    "aria-disabled",
]);

/** `ariaDescribedby` → `aria-describedby`; other keys unchanged. */
function ariaAttributeName(key: string): string {
    return /^aria[A-Z]/.test(key) ? `aria-${key.slice(4).toLowerCase()}` : key;
}

export function attrsForPlaintext(
    source: Record<string, unknown> | undefined,
): Record<string, unknown> {
    const forwarded: Record<string, unknown> = {};
    if (source === undefined || source === null) return forwarded;
    for (const key of Object.keys(source)) {
        if (TEXT_ATTRIBUTES.has(key) || key.startsWith("data-")) {
            forwarded[key] = source[key];
            continue;
        }
        const name = ariaAttributeName(key);
        if (!name.startsWith("aria-") || CONTROL_STATE_ARIA.has(name)) continue;
        // The kebab-case key wins over its camelCase spelling.
        if (name !== key && Object.prototype.hasOwnProperty.call(source, name)) continue;
        forwarded[name] = source[key];
    }
    return forwarded;
}
