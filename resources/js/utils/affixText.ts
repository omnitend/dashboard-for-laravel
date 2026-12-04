/**
 * How a value and its unit text join into one line of plaintext (#260):
 * DXFieldAffixGroup's text ("120 minutes", "£120") and DXCurrencyInput's
 * plaintext amount ("£12.50") both go through here, so the two never
 * disagree. Internal: not exported from the package.
 */

/** A unit that ends in a letter or digit is a word or code ("approx",
 *  "every", "CHF"), spaced from the value; anything else is a symbol ("£",
 *  "$", "@", "~") and sits against it. */
function endsInWord(text: string): boolean {
    return /[\p{L}\p{N}]$/u.test(text);
}

/**
 * The value with its leading unit: "£120", "CHF 120", "approx 120". A
 * negative number keeps its minus first when the unit is a symbol, "-£5.00"
 * rather than "£-5.00"; after a word it stays with the number ("approx -5").
 */
export function withPrependText(prepend: string | undefined, valueText: string): string {
    if (prepend === undefined || prepend === "") return valueText;
    if (endsInWord(prepend)) return `${prepend} ${valueText}`;
    if (/^-[\d.]/.test(valueText)) return `-${prepend}${valueText.slice(1)}`;
    return `${prepend}${valueText}`;
}

/** The text with its trailing unit: "20%" (a unit starting with "%" sits
 *  against its number), otherwise after a space, "120 minutes". */
export function withAppendText(text: string, append: string | undefined): string {
    if (append === undefined || append === "") return text;
    return append.startsWith("%") ? `${text}${append}` : `${text} ${append}`;
}
