/**
 * Turns dates into words, like toLocaleDateString, but builds each formatter only
 * once. Building one is slow (on Android very), and a list needs several per row.
 */
export function dateFormat(locale: string, options: Intl.DateTimeFormatOptions) {
  let made: Intl.DateTimeFormat | undefined;
  return (date: Date | string): string => {
    const d = typeof date === "string" ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return "Invalid Date";
    return (made ??= new Intl.DateTimeFormat(locale, options)).format(d);
  };
}
