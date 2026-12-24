export type InputType = 'money' | 'rate' | 'int' | 'dec' | 'date';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export const toFa = (s: string | number) => String(s).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

/** رقم فارسی و عربی را به لاتین تبدیل می‌کند. */
export const toEn = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

export function num(value: number, digits = 0, suffix = ''): string {
  const rounded = Number(value.toFixed(digits)) || 0;
  const text = toFa(
    Math.abs(rounded)
      .toLocaleString('en-US', { maximumFractionDigits: digits })
      .replace(/,/g, '٬')
      .replace('.', '٫'),
  );
  // نویسه‌های جداساز جهت، علامت منفی را در متن راست‌به‌چپ سمت چپ عدد نگه می‌دارند
  return rounded < 0 ? `\u2066\u2212${text}${suffix}\u2069` : text + suffix;
}

export const pct = (value: number) => num(value, 2, '٪');

const SCALES: [number, string][] = [
  [1e12, 'هزار میلیارد'],
  [1e9, 'میلیارد'],
  [1e6, 'میلیون'],
  [1e3, 'هزار'],
];

export function short(value: number): string {
  const abs = Math.abs(value);
  const scale = SCALES.find(([size]) => abs >= size);
  if (!scale) return num(value);
  return `${num(value / scale[0], abs / scale[0] < 100 ? 1 : 0)} ${scale[1]}`;
}

export function spell(value: number): string {
  const parts: string[] = [];
  let rest = Math.round(value);
  for (const [size, name] of [...SCALES, [1, ''] as [number, string]]) {
    const count = Math.floor(rest / size);
    if (count) parts.push(`${num(count)} ${name}`.trim());
    rest -= count * size;
  }
  return parts.join(' و ') || '۰';
}

/** ورودی کاربر را به متن خام با رقم لاتین تبدیل می‌کند؛ همین متن ذخیره می‌شود. */
export function clean(type: InputType, input: string): string {
  const text = toEn(input);
  if (type === 'money') return text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15);
  if (type === 'int') return text.replace(/\D/g, '').slice(0, 5);
  if (type === 'date') return text.replace(/[^\d/.-]/g, '').slice(0, 10);
  const [whole, ...fraction] = text.replace(/[٫،,/]/g, '.').replace(/[^\d.]/g, '').split('.');
  return whole.slice(0, 9) + (fraction.length ? `.${fraction.join('').slice(0, 4)}` : '');
}

/** متن خام را برای نمایش در فیلد آماده می‌کند. */
export function show(type: InputType, raw: string): string {
  if (type === 'money') return raw === '' ? '' : num(Number(raw));
  if (type === 'date') return toFa(raw);
  return toFa(raw).replace('.', '٫');
}
