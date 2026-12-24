import { toEn, toFa } from './numbers';

export interface JalaliDate {
  /** شماره ترتیبی روز؛ تفاضل دو مقدار، تعداد روزهای بین دو تاریخ است. */
  day: number;
  text: string;
}

export function dayNumber(year: number, month: number, day: number): number {
  const y = year + 1595;
  const beforeMonth = month < 7 ? (month - 1) * 31 : (month - 7) * 30 + 186;
  return 365 * y + Math.floor(y / 33) * 8 + Math.floor(((y % 33) + 3) / 4) + beforeMonth + day;
}

export function monthLength(year: number, month: number): number {
  if (month < 7) return 31;
  if (month < 12) return 30;
  return dayNumber(year + 1, 1, 1) - dayNumber(year, 12, 1);
}

export function parseJalali(input: string): JalaliDate | null {
  const match = toEn(input).trim().match(/^(1[2-5]\d\d)[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > monthLength(year, month)) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { day: dayNumber(year, month, day), text: toFa(`${year}/${pad(month)}/${pad(day)}`) };
}
