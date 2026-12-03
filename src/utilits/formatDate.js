export function formatDate(dateString) {
  if (!dateString) return "-";
  const raw = String(dateString).trim();
  const isoDay = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDay) {
    return `${isoDay[3]}/${isoDay[2]}/${isoDay[1]}`;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
}

export const formatDue = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const utcDate = new Date(dateStr);
  if (Number.isNaN(utcDate.getTime())) return dateStr;
  const dhakaOffset = 6 * 60;
  const localDate = new Date(utcDate.getTime() + dhakaOffset * 60 * 1000);
  return localDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};
