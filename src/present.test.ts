import { describe, expect, it } from 'vitest';
import { MODE_IDS, MODES } from './modes';
import { present } from './present';
import { initialState, restore, withUnit } from './state';

const KINDS = ['fixed', 'step', 'grace', 'custom'];

describe('نتیجه', () => {
  it('عددهای نمونه', () => {
    const state = initialState();
    const big = (patch: object) => present({ ...state, ...patch }).big;
    expect(big({ mode: 'daily' })).toBe('۶٬۳۱۵٬۰۶۸');
    expect(big({ mode: 'simple' })).toBe('۸٬۵۴۱٬۶۶۷');
    expect(big({ mode: 'yearly' })).toBe('۲۲٫۵۴٪');
    expect(big({ mode: 'loan' })).toBe('۱۱٬۶۱۲٬۹۱۶');
    expect(big({ mode: 'loanRate' })).toBe('۳۴٫۶۵٪');
  });
  it('با فیلد خالی، صفر یا خیلی بزرگ خراب نمی‌شود', () => {
    for (const mode of MODE_IDS)
      for (const kind of KINDS)
        for (const fill of ['', '0', '99999']) {
          const state = { ...initialState(), mode };
          for (const f of MODES[mode].fields) if (f.type !== 'choice') state.values[mode][f.key] = fill;
          if (mode === 'loan') state.values.loan.kind = kind;
          if (fill === '') Object.assign(state, { transactions: [], payments: [] });
          expect(/NaN|∞|null|undefined/.test(JSON.stringify(present(state))), `${mode} ${kind} «${fill}»`).toBe(false);
        }
  });
});

describe('وضعیت', () => {
  it('تبدیل واحد رفت و برگشت دارد', () => {
    const state = initialState();
    const rial = withUnit(state, 'ریال');
    expect(rial.values.loan.principal).toBe('3000000000');
    expect(rial.payments[0].amount).toBe('80000000');
    expect(withUnit(rial, 'تومان')).toEqual(state);
  });
  it('ذخیره و بازیابی', () => {
    const state = withUnit({ ...initialState(), mode: 'loan', transactions: [] }, 'ریال');
    expect(restore(JSON.stringify(state))).toEqual(state);
  });
  it('داده خراب به مقدار اولیه برمی‌گردد', () => {
    for (const bad of [null, '', '{', '[]', '5', '{"mode":"x","values":{"loan":{"kind":"zzz","principal":5}},"payments":[{}]}'])
      expect(restore(bad)).toEqual(initialState());
  });
});
