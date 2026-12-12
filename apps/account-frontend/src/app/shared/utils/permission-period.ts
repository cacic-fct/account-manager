import { formatLocalizedDate } from './date-fns';

export function formatPermissionPeriod({
  validFrom,
  validUntil,
}: {
  validFrom?: string | null;
  validUntil?: string | null;
}): string {
  const start = validFrom && formatLocalizedDate(validFrom, 'Pp');
  const end = validUntil && formatLocalizedDate(validUntil, 'Pp');
  if (start && end) return `${start} até ${end}`;
  if (start) return `A partir de ${start}`;
  if (end) return `Até ${end}`;
  return 'Por tempo indeterminado';
}
