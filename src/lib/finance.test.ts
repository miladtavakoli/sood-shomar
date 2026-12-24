import { describe, expect, it } from 'vitest';
import {
  compoundGrowth,
  dailyInterest,
  effectiveRate,
  gracePayments,
  impliedRate,
  levelPayment,
  loanCost,
  loanSchedule,
  realRate,
  stepPayments,
  trade,
} from './finance';

describe('سود روزشمار', () => {
  const base = { principal: 1000, rate: 0.365, from: 0, to: 10, basis: 365 };
  it('بدون تراکنش، سود ساده روزانه است', () => {
    expect(dailyInterest({ ...base, movements: [] }).interest).toBeCloseTo(10);
  });
  it('واریز از همان روز سود می‌گیرد', () => {
    const r = dailyInterest({ ...base, movements: [{ day: 5, amount: 1000 }] });
    expect(r.segments.map((s) => [s.days, s.balance])).toEqual([[5, 1000], [5, 2000]]);
    expect(r.interest).toBeCloseTo(15);
  });
  it('ترتیب ورود تراکنش‌ها مهم نیست و بیرون بازه حساب نمی‌شود', () => {
    const r = dailyInterest({
      ...base,
      movements: [{ day: 8, amount: -500 }, { day: 2, amount: 500 }, { day: 10, amount: 999 }, { day: -1, amount: 999 }],
    });
    expect(r.interest).toBeCloseTo(2 + 6 * 1.5 + 2);
  });
  it('مانده منفی سود منفی نمی‌سازد', () => {
    const r = dailyInterest({ ...base, movements: [{ day: 5, amount: -3000 }] });
    expect(r.interest).toBeCloseTo(5);
    expect(r.overdrawn).toBe(true);
  });
  it('برداشت و واریز یک روز با هم سنجیده می‌شود', () => {
    const r = dailyInterest({ ...base, movements: [{ day: 5, amount: -3000 }, { day: 5, amount: 3000 }] });
    expect(r.overdrawn).toBe(false);
  });
});

describe('سود مرکب و نرخ مؤثر', () => {
  it('۱۲٪ ماهانه برابر ۱۲٫۶۸٪ سالانه است', () => {
    expect(effectiveRate(0.12, 12)).toBeCloseTo(0.126825, 6);
  });
  it('رشد یک‌ساله با نرخ مؤثر یکی است', () => {
    for (const perYear of [365, 12, 4, 1]) {
      const end = compoundGrowth({ principal: 1000, monthly: 0, rate: 0.2, months: 12, perYear })[12];
      expect(end.balance).toBeCloseTo(1000 * (1 + effectiveRate(0.2, perYear)));
    }
  });
  it('واریز ماهانه با نرخ صفر فقط جمع می‌شود', () => {
    expect(compoundGrowth({ principal: 100, monthly: 10, rate: 0, months: 12, perYear: 12 })[12]).toEqual({ month: 12, paidIn: 220, balance: 220 });
  });
  it('تورم برابر، سود واقعی را صفر می‌کند', () => {
    expect(realRate(0.3, 0.3)).toBeCloseTo(0);
  });
});

describe('معامله', () => {
  const input = { buy: 100, sell: 120, quantity: 10, buyFee: 0.01, sellFee: 0.02, days: 365, bankRate: 0.2 };
  it('کارمزد دو طرف را کم می‌کند', () => {
    const t = trade(input);
    expect(t.profit).toBeCloseTo(1176 - 1010);
    expect(t.bankInterest).toBeCloseTo(202);
  });
  it('در قیمت سربه‌سر سود صفر است', () => {
    expect(trade({ ...input, sell: trade(input).breakEven! }).profit).toBeCloseTo(0);
  });
});

describe('وام', () => {
  const P = 300_000_000;
  const i = 0.23 / 12;
  const endOf = (payments: number[], unpaid = 0) => loanSchedule(P, i, payments, unpaid).periods.at(-1)!.balance;

  it('همه انواع با قسط آخر صفر می‌شوند', () => {
    expect(endOf(Array(36).fill(levelPayment(P, i, 36)))).toBe(0);
    expect(endOf(stepPayments(P, i, 40, 0.2))).toBe(0);
    expect(endOf(gracePayments(P, i, 36, 6, true))).toBe(0);
    expect(endOf(gracePayments(P, i, 36, 6, false), 6)).toBe(0);
  });
  it('جمع سود دوره‌ها برابر کل سود است', () => {
    const s = loanSchedule(P, i, gracePayments(P, i, 36, 6, false), 6);
    expect(s.periods.reduce((sum, p) => sum + p.interest, 0)).toBeCloseTo(s.totalInterest, 0);
  });
  it('پلکانی با افزایش صفر همان قسط ثابت است', () => {
    expect(stepPayments(P, i, 36, 0)[0]).toBeCloseTo(levelPayment(P, i, 36));
  });
  it('قسط هر سال به نسبت افزایش بالا می‌رود', () => {
    const p = stepPayments(P, i, 36, 0.2);
    expect(p[11]).toBe(p[0]);
    expect(p[12] / p[0]).toBeCloseTo(1.2);
  });
  it('نرخ واقعی را از روی قسط‌ها پیدا می‌کند', () => {
    expect(impliedRate(P, stepPayments(P, i, 36, 0.2))! * 12).toBeCloseTo(0.23, 8);
    expect(impliedRate(P, [P])).toBeCloseTo(0);
    expect(impliedRate(P, [P - 1])).toBeNull();
    expect(impliedRate(P, [])).toBeNull();
  });
  it('بزرگ‌تر شدن بدهی را تشخیص می‌دهد', () => {
    expect(loanSchedule(P, i, stepPayments(P, i, 120, 0.2)).debtGrows).toBe(true);
    expect(loanSchedule(P, i, stepPayments(P, i, 36, 0.2)).debtGrows).toBe(false);
  });
  it('با تغییر قسط وسط سال ردیف تازه می‌سازد', () => {
    const { periods } = loanSchedule(P, i, gracePayments(P, i, 36, 6, true));
    expect(periods.map((p) => [p.from, p.to])).toEqual([[1, 6], [7, 12], [13, 24], [25, 36]]);
  });
});

describe('درصد سود وام', () => {
  const base = { principal: 50, payment: 70, count: 1, interval: 12, fee: 0 };
  it('یک بازپرداخت بعد از یک سال', () => {
    expect(loanCost(base).perYear).toBeCloseTo(0.4);
    expect(loanCost({ ...base, interval: 6 }).perYear).toBeCloseTo(0.8);
  });
  it('نرخ معلوم را پس می‌دهد', () => {
    for (const interval of [1, 3, 6, 12]) {
      const payment = levelPayment(50e6, (0.23 * interval) / 12, 24);
      expect(loanCost({ principal: 50e6, payment, count: 24, interval, fee: 0 }).perYear).toBeCloseTo(0.23, 8);
    }
  });
  it('کارمزد اول وام نرخ را بالا می‌برد', () => {
    const withFee = loanCost({ ...base, fee: 0.1 });
    expect(withFee.cost).toBeCloseTo(25);
    expect(withFee.perYear).toBeCloseTo(70 / 45 - 1);
  });
  it('بازپرداخت کمتر از وام نرخ ندارد', () => {
    expect(loanCost({ ...base, payment: 40 }).perYear).toBeNull();
  });
});
