// Turns '2027-03-14' and '18:00' into 'Sunday, March 14, 2027 at 6:00 PM'.
export function formatEventDate(date: string, time: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  const when = new Date(year, month - 1, day, hours, minutes);

  const dayText = when.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timeText = when.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${dayText} at ${timeText}`;
}

// Turns an ISO date-time like '2027-03-14T17:00:00Z' into
// 'Sunday, March 14, 2027 at 6:00 PM' (in the visitor's own time zone).
export function formatEventDateTime(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return formatEventDate(
    `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`,
    `${pad(when.getHours())}:${pad(when.getMinutes())}`,
  );
}
