import type { InputType } from './lib/numbers';

export type ModeId = 'daily' | 'simple' | 'compound' | 'yearly' | 'trade' | 'loan' | 'loanRate';

export interface Field {
  key: string;
  label: string;
  type: InputType | 'choice';
  initial: string;
  unit?: string;
  /** بیشترین مقداری که در محاسبه می‌آید */
  limit?: number;
  slider?: { min: number; max: number; step: number };
  options?: [value: string, label: string][];
  half?: boolean;
  /** فقط وقتی دیده می‌شود که فیلد key یکی از این مقدارها را داشته باشد */
  when?: { key: string; is: string[] };
}

export interface Mode {
  name: string;
  about: string;
  icon: string;
  fields: Field[];
}

const RATE = { min: 0, max: 50, step: 0.5 };

export const FREQUENCIES: [string, string][] = [
  ['365', 'روزانه'],
  ['12', 'ماهانه'],
  ['4', 'سه‌ماهه'],
  ['1', 'سالانه'],
];

export const INTERVALS: [string, string][] = [
  ['1', 'ماهانه'],
  ['3', 'سه‌ماهه'],
  ['6', 'شش‌ماهه'],
  ['12', 'سالانه'],
];

const money = (key: string, label: string, initial: string): Field => ({ key, label, type: 'money', initial });
const rate = (key: string, label: string, initial: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  type: 'rate',
  initial,
  unit: '٪',
  limit: 200,
  slider: RATE,
  ...more,
});
const count = (key: string, label: string, initial: string, unit: string, limit: number, more: Partial<Field> = {}): Field => ({
  key,
  label,
  type: 'int',
  initial,
  unit,
  limit,
  ...more,
});
const choice = (key: string, label: string, options: [string, string][], initial: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  type: 'choice',
  options,
  initial,
  ...more,
});

export const MODES: Record<ModeId, Mode> = {
  daily: {
    name: 'روزشمار',
    about: 'سود روی مانده هر روز حساب می‌شود؛ هر واریز یا برداشت از همان روز اثر می‌گذارد.',
    icon: 'M3 6.5A2.5 2.5 0 0 1 5.5 4h9A2.5 2.5 0 0 1 17 6.5v8a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 14.5zM3 8.5h14M7 2.5V5M13 2.5V5M10 11v3',
    fields: [
      money('principal', 'مانده اول دوره', '500000000'),
      rate('rate', 'نرخ سود سالانه', '5'),
      { key: 'from', label: 'از تاریخ', type: 'date', initial: '1405/07/01', half: true },
      { key: 'to', label: 'تا تاریخ', type: 'date', initial: '1405/10/01', half: true },
      choice('basis', 'روزهای سال', [['365', '۳۶۵ روز'], ['366', '۳۶۶ روز'], ['360', '۳۶۰ روز']], '365'),
    ],
  },
  simple: {
    name: 'سپرده ساده',
    about: 'سود هر ماه به شما پرداخت می‌شود و به اصل سپرده اضافه نمی‌شود.',
    icon: 'M3.5 6c0-1.4 2.9-2.5 6.5-2.5S16.5 4.6 16.5 6 13.6 8.5 10 8.5 3.5 7.4 3.5 6zM3.5 6v4c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V6M3.5 10v4c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-4',
    fields: [
      money('principal', 'مبلغ سپرده', '500000000'),
      rate('rate', 'نرخ سود سالانه', '20.5'),
      count('months', 'مدت سپرده', '12', 'ماه', 480, { slider: { min: 1, max: 60, step: 1 } }),
    ],
  },
  compound: {
    name: 'سود مرکب',
    about: 'سود هر دوره روی سپرده می‌ماند و خودش هم سود می‌گیرد.',
    icon: 'M3 16c7 0 11-4 13-12M12 5l4-1.5L17.5 7.5M3 16h14',
    fields: [
      money('principal', 'سرمایه اولیه', '500000000'),
      money('monthly', 'واریز ماهانه', '10000000'),
      rate('rate', 'نرخ سود سالانه', '20.5'),
      count('years', 'مدت', '10', 'سال', 40, { slider: { min: 1, max: 30, step: 1 } }),
      choice('perYear', 'افزوده شدن سود به اصل', FREQUENCIES, '12'),
    ],
  },
  yearly: {
    name: 'نرخ مؤثر سالانه',
    about: 'نرخ اسمی بانک را به سود واقعی یک سال تبدیل کنید و اثر تورم را ببینید.',
    icon: 'M5 15L15 5M6.5 8.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13.5 15.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    fields: [
      money('principal', 'مبلغ', '500000000'),
      rate('rate', 'نرخ اسمی سالانه', '20.5'),
      rate('inflation', 'تورم سالانه', '30', { slider: { min: 0, max: 100, step: 0.5 } }),
      choice('perYear', 'افزوده شدن سود به اصل', FREQUENCIES, '12'),
    ],
  },
  trade: {
    name: 'سود و زیان',
    about: 'نتیجه خالص خرید و فروش سهم، طلا، ارز یا کالا، بعد از کارمزد.',
    icon: 'M6.5 16V4M3.5 7l3-3 3 3M13.5 4v12M10.5 13l3 3 3-3',
    fields: [
      money('buy', 'قیمت خرید هر واحد', '8000000'),
      money('sell', 'قیمت فروش هر واحد', '9400000'),
      { key: 'quantity', label: 'تعداد', type: 'dec', initial: '50', unit: 'واحد', half: true },
      count('days', 'مدت نگهداری', '120', 'روز', 36500, { half: true }),
      rate('buyFee', 'کارمزد خرید', '0.4', { slider: undefined, half: true }),
      rate('sellFee', 'کارمزد فروش', '0.9', { slider: undefined, half: true, limit: 100 }),
      rate('rate', 'نرخ سود بانکی برای مقایسه', '20.5'),
    ],
  },
  loan: {
    name: 'اقساط وام',
    about: 'وام با قسط ثابت، پلکانی، با دوره تنفس، یا قسط‌هایی که خود بانک گفته است.',
    icon: 'M3 8l7-4.5L17 8zM5 8v6M10 8v6M15 8v6M3 16.5h14',
    fields: [
      choice('kind', 'نوع اقساط', [['fixed', 'ثابت'], ['step', 'پلکانی'], ['grace', 'با تنفس'], ['custom', 'دلخواه']], 'fixed'),
      money('principal', 'مبلغ وام', '300000000'),
      rate('rate', 'نرخ سود سالانه', '23', { when: { key: 'kind', is: ['fixed', 'step', 'grace'] } }),
      count('months', 'کل مدت وام', '36', 'ماه', 480, {
        slider: { min: 1, max: 120, step: 1 },
        when: { key: 'kind', is: ['fixed', 'step', 'grace'] },
      }),
      rate('raise', 'افزایش قسط در هر سال', '20', { when: { key: 'kind', is: ['step'] } }),
      count('grace', 'دوره تنفس (جزو کل مدت)', '6', 'ماه', 479, {
        slider: { min: 0, max: 24, step: 1 },
        when: { key: 'kind', is: ['grace'] },
      }),
      choice('duringGrace', 'پرداخت در دوره تنفس', [['none', 'بدون پرداخت'], ['interest', 'فقط سود']], 'none', { when: { key: 'kind', is: ['grace'] } }),
    ],
  },
  loanRate: {
    name: 'درصد سود وام',
    about: 'مبلغ وام و مبلغی را که پس می‌دهید وارد کنید تا معلوم شود واقعاً چند درصد سود می‌گیرند.',
    icon: 'M5 2.5h10v15l-2.5-1.5L10 17.5l-2.5-1.5L5 17.5zM8 11.5l4-5M8 7h.01M12 11h.01',
    fields: [
      money('principal', 'مبلغ وام', '50000000'),
      choice('known', 'کدام را می‌دانید؟', [['total', 'کل بازپرداخت'], ['payment', 'مبلغ هر قسط']], 'total'),
      { ...money('total', 'کل بازپرداخت', '70000000'), when: { key: 'known', is: ['total'] } },
      { ...money('payment', 'مبلغ هر قسط', '3000000'), when: { key: 'known', is: ['payment'] } },
      count('count', 'تعداد اقساط', '24', 'قسط', 480, { slider: { min: 1, max: 120, step: 1 } }),
      choice('interval', 'فاصله قسط‌ها', INTERVALS, '1'),
      rate('fee', 'کارمزدی که اول وام کم می‌شود', '0', { slider: undefined, limit: 99 }),
    ],
  },
};

export const MODE_IDS = Object.keys(MODES) as ModeId[];
