/**
 * Casing for a DXTable `itemName` ("booking period") where it is shown.
 *
 * Titles and buttons ("New Booking Period", "Create Booking Period") take
 * Title Case; a sentence that starts with the name ("Booking period
 * created successfully") takes a capital first letter; mid-sentence uses
 * ("No booking periods found") keep the name as written.
 */

/**
 * Upper-cases the first letter of each space-separated word and leaves the
 * rest as written, so "SKU" stays "SKU" and "product's" does not become
 * "Product'S" (a `\b\w` replace capitalised the letter after an apostrophe).
 * A deliberately cased word ("ePOS", "iPad") is left alone. An empty name
 * reads as "Item".
 */
export function titleCaseItemName(itemName: string | undefined): string {
    const noun = itemName?.trim() || "item";
    return noun
        .split(/(\s+)/)
        .map((word) => (word.trim() === "" ? word : capitaliseFirst(word)))
        .join("");
}

/**
 * Upper-cases the first character, for text that starts a sentence, unless
 * the first word is deliberately cased ("ePOS favourite created" stays as
 * written).
 */
export function capitaliseFirst(text: string): string {
    if (isDeliberatelyCased(text.split(/\s/, 1)[0])) {
        return text;
    }
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * A word whose leading run of letters has a capital after its first
 * character ("ePOS", "iPad", "McDonald's") was cased on purpose;
 * capitalising its first letter would turn "ePOS" into "EPOS". Only that
 * leading run counts, so "non-UK" (an acronym after a hyphen) is still
 * capitalised. All-capitals words ("SKU") are unaffected either way. (A
 * "starts with two lower-case letters" rule would also skip one-letter
 * words: "a la carte".)
 */
function isDeliberatelyCased(word: string): boolean {
    const leadingLetters = word.match(/^\p{L}+/u)?.[0] ?? "";
    const rest = leadingLetters.slice(1);
    return rest !== rest.toLowerCase();
}
