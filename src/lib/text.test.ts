import { describe, expect, it } from 'vitest';
import { dayNumber, monthLength, parseJalali } from './jalali';
import { clean, num, show, spell } from './numbers';

describe('عدد', () => {
  it('رقم فارسی، عربی و لاتین را می‌پذیرد', () => {
    expect(clean('money', '۵۰۰٬۰۰۰')).toBe('500000');
    expect(clean('money', '٥٠٠,000')).toBe('500000');
    expect(clean('rate', '۲۰٫۵')).toBe('20.5');
    expect(clean('rate', '20/5')).toBe('20.5');
  });
  it('اعشار نیمه‌کاره هنگام تایپ از بین نمی‌رود', () => {
    expect(show('rate', clean('rate', '۲۰٫'))).toBe('۲۰٫');
  });
  it('نمایش فارسی', () => {
    expect(num(1234567)).toBe('۱٬۲۳۴٬۵۶۷');
    expect(num(-0.4)).toBe('۰');
    expect(spell(1_250_000_000)).toBe('۱ میلیارد و ۲۵۰ میلیون');
  });
});

describe('تاریخ شمسی', () => {
  it('با تقویم مرورگر یکی است', () => {
    const format = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    const start = Date.UTC(1971, 2, 21);
    let previous: number | null = null;
    for (let d = 0; d < 80 * 365; d++) {
      const parts = Object.fromEntries(format.formatToParts(start + d * 86_400_000).map((p) => [p.type, p.value]));
      const n = dayNumber(Number(parts.year), Number(parts.month), Number(parts.day));
      if (previous !== null && n !== previous + 1) throw new Error(`ناپیوستگی در ${parts.year}/${parts.month}/${parts.day}`);
      previous = n;
    }
  });
  it('سال کبیسه', () => {
    expect(monthLength(1403, 12)).toBe(30);
    expect(monthLength(1404, 12)).toBe(29);
  });
  it('تاریخ نادرست را رد می‌کند', () => {
    expect(parseJalali('۱۴۰۵/۱۲/۳۰')).toBeNull();
    expect(parseJalali('1405/13/01')).toBeNull();
    expect(parseJalali('1405/7/1')?.text).toBe('۱۴۰۵/۰۷/۰۱');
  });
});
