// Dates are calendar values. Appointment times are local to the workshop in Vietnam.
export function validDate(value: string, allowTime = false) {
  const pattern = allowTime
    ? /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d)?$/
    : /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(value)) return false;
  const date = value.slice(0, 10);
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
}

export function displayDate(value?: string) {
  if (!value) return '—';
  const [date, time] = value.split('T');
  return date.split('-').reverse().join('/') + (time ? ' ' + time : '');
}

export function overdue(value?: string, now = Date.now()) {
  if (!value) return false;
  const end = value.length === 10 ? value + 'T23:59:59.999' : value + ':00';
  return now > Date.parse(end + '+07:00');
}
