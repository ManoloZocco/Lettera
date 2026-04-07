/**
 * Formats a Unix timestamp (seconds) as a human-readable relative date.
 * Localizes output for Italian and English.
 */
export function relativeDate(timestamp: number, locale: string = "it"): string {
  const now = Date.now();
  const date = new Date(timestamp * 1000);
  const diffMs = now - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  const isIt = locale.startsWith("it");

  if (diffDays === 0) return isIt ? "Oggi" : "Today";
  if (diffDays === 1) return isIt ? "Ieri" : "Yesterday";
  if (diffDays < 7) {
    return isIt ? `${diffDays} giorni fa` : `${diffDays} days ago`;
  }

  const currentYear = new Date().getFullYear();
  const fileYear = date.getFullYear();

  const monthsIt = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const months = isIt ? monthsIt : monthsEn;
  const day = date.getDate();
  const month = months[date.getMonth()];

  if (fileYear === currentYear) {
    return isIt ? `${day} ${month}` : `${month} ${day}`;
  }

  return isIt ? `${day} ${month} ${fileYear}` : `${month} ${day}, ${fileYear}`;
}
