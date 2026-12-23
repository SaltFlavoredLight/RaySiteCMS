/**
 * Checks whether a value is a non-empty string.
 * @param value - Value to validate.
 * @returns True when `value` is a non-whitespace string.
 */
export function isValidString(value: unknown): value is string {
    return typeof value === 'string' && value.trim() !== '';
}

/**
 * Returns the primary string if valid, otherwise returns the fallback string.
 * @param primary - Candidate string value.
 * @param fallback - Fallback string used when `primary` is invalid or empty.
 * @returns A guaranteed `string`.
 */
export function stringSwitcher(primary: unknown, fallback: string = ''): string {
    if (isValidString(primary)) {
        return primary;
    }

    return fallback;
}

/**
 * Runs `onValidString` with `value` and `content` when `value` is a non-empty string,
 * or runs `onInvalid` with `content` otherwise.
 * @param value - Candidate value to test.
 * @param content - Extra data or context forwarded to the chosen callback.
 * @param onValidString - Callback invoked when `value` is a valid string.
 * @param onInvalid - Fallback callback invoked when `value` is invalid (defaults to returning `null`).
 * @returns The return value of whichever callback runs.
 */
export function returnDeterminer<TValid, TInvalid = null, TContent = undefined>(
  value: unknown,
  content: TContent,
  onValidString: (validValue: string, content: TContent) => TValid,
  onInvalid: (content: TContent) => TInvalid = () => null as TInvalid
): TValid | TInvalid {
  if (isValidString(value)) {
    return onValidString(value, content);
  }

  return onInvalid(content);
}