import NepaliDate, { dateConfigMap } from 'nepali-date-converter';

const nepaliMonths = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Aswin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

export type DateSystem = 'AD' | 'BS';

export const nepaliYears = Object.keys(dateConfigMap).map(Number);
export const nepaliDateError = `Enter a valid BS date as YYYY-MM-DD (supported years: ${Math.min(...nepaliYears)}-${Math.max(...nepaliYears)}).`;
export const nepaliDateTimeError = `Enter a valid BS date and time as YYYY-MM-DDTHH:mm (supported years: ${Math.min(...nepaliYears)}-${Math.max(...nepaliYears)}).`;

function getDateParts(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return { year, month, day };
}

export function isValidNepaliDate(value: string) {
  const date = getDateParts(value);
  if (!date) return false;

  const monthName = nepaliMonths[date.month - 1];
  const daysInMonth = monthName && dateConfigMap[String(date.year)]?.[monthName];
  return Boolean(daysInMonth && date.day >= 1 && date.day <= daysInMonth);
}

export function convertNepaliDateToAd(value: string): string | null {
  const date = getDateParts(value);
  if (!date || !isValidNepaliDate(value)) return null;

  const adDate = new NepaliDate(date.year, date.month - 1, date.day).getAD();
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${adDate.year}-${pad(adDate.month + 1)}-${pad(adDate.date)}`;
}

export function convertAdDateToNepali(value: string): string | null {
  const date = getDateParts(value);
  if (!date) return null;

  const jsDate = new Date(0);
  jsDate.setFullYear(date.year, date.month - 1, date.day);
  jsDate.setHours(0, 0, 0, 0);
  if (
    jsDate.getFullYear() !== date.year ||
    jsDate.getMonth() !== date.month - 1 ||
    jsDate.getDate() !== date.day
  ) {
    return null;
  }

  const bsDate = new NepaliDate(jsDate).getBS();
  const pad = (part: number) => String(part).padStart(2, '0');
  const result = `${bsDate.year}-${pad(bsDate.month + 1)}-${pad(bsDate.date)}`;
  return isValidNepaliDate(result) ? result : null;
}

export function convertCalendarDate(
  value: string,
  from: DateSystem,
  to: DateSystem,
): string | null {
  if (!value) return '';
  if (from === to) return value;

  const separator = value.indexOf('T');
  const datePart = separator === -1 ? value : value.slice(0, separator);
  const timePart = separator === -1 ? '' : value.slice(separator);
  if (timePart && !/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(timePart)) return null;
  const convertedDate =
    from === 'BS' ? convertNepaliDateToAd(datePart) : convertAdDateToNepali(datePart);

  return convertedDate ? `${convertedDate}${timePart}` : null;
}
