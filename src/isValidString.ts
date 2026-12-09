/**
 * Check if it's valid.
 * @param value the string is valid or not
 * @returns boolean, true if that's correct markdown, false if it's not.
 */
export function isValidString(value: any) {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * If your first string is empty, return second string
 * @param string1 First String
 * @param string2 Fallback String
 * @returns 
 */
export function stringSwitcher(string1: any, string2 = "") {
    if (isValidString(string1)) {
        return string1
    } else {
        return string2
    }
}