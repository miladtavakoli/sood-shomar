import { useEffect, useState } from 'react';
import { MODE_IDS, MODES, type ModeId } from './modes';

export type Unit = 'تومان' | 'ریال';
export interface Transaction {
  id: number;
  kind: 'in' | 'out';
  date: string;
  amount: string;
}
export interface PaymentGroup {
  id: number;
  count: string;
  amount: string;
}
export type Values = Record<ModeId, Record<string, string>>;

export interface AppState {
  mode: ModeId;
  unit: Unit;
  values: Values;
  transactions: Transaction[];
  payments: PaymentGroup[];
}

const STORAGE_KEY = 'soodshomar:v1';

export function initialState(): AppState {
  const values = {} as Values;
  for (const id of MODE_IDS) values[id] = Object.fromEntries(MODES[id].fields.map((f) => [f.key, f.initial]));
  return {
    mode: 'daily',
    unit: 'تومان',
    values,
    transactions: [
      { id: 1, kind: 'in', date: '1405/08/10', amount: '200000000' },
      { id: 2, kind: 'out', date: '1405/09/05', amount: '350000000' },
    ],
    payments: [
      { id: 1, count: '12', amount: '8000000' },
      { id: 2, count: '12', amount: '11000000' },
      { id: 3, count: '12', amount: '16000000' },
    ],
  };
}

export const nextId = (items: { id: number }[]) => Math.max(0, ...items.map((x) => x.id)) + 1;

/** با عوض شدن واحد، همه مبلغ‌ها هم تبدیل می‌شوند تا ارزششان ثابت بماند. */
export function withUnit(state: AppState, unit: Unit): AppState {
  if (unit === state.unit) return state;
  const convert = (raw: string) =>
    raw === '' ? '' : String(unit === 'ریال' ? Number(raw) * 10 : Math.round(Number(raw) / 10));
  const values = {} as Values;
  for (const id of MODE_IDS) {
    values[id] = { ...state.values[id] };
    for (const f of MODES[id].fields) if (f.type === 'money') values[id][f.key] = convert(values[id][f.key]);
  }
  return {
    ...state,
    unit,
    values,
    transactions: state.transactions.map((x) => ({ ...x, amount: convert(x.amount) })),
    payments: state.payments.map((x) => ({ ...x, amount: convert(x.amount) })),
  };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** داده ذخیره‌شده ممکن است قدیمی یا خراب باشد؛ هر بخش نامعتبر با مقدار اولیه جایگزین می‌شود. */
export function restore(json: string | null): AppState {
  const base = initialState();
  let saved: unknown;
  try {
    saved = JSON.parse(json ?? 'null');
  } catch {
    return base;
  }
  if (!isObject(saved)) return base;
  if (MODE_IDS.includes(saved.mode as ModeId)) base.mode = saved.mode as ModeId;
  if (saved.unit === 'تومان' || saved.unit === 'ریال') {
    const converted = withUnit(base, saved.unit);
    Object.assign(base, converted);
  }
  if (isObject(saved.values)) {
    for (const id of MODE_IDS) {
      const group = saved.values[id];
      if (!isObject(group)) continue;
      for (const f of MODES[id].fields) {
        const value = group[f.key];
        if (typeof value !== 'string') continue;
        if (f.options && !f.options.some(([option]) => option === value)) continue;
        base.values[id][f.key] = value;
      }
    }
  }
  const rows = <T extends { id: number }>(list: unknown, valid: (x: Record<string, unknown>) => boolean): T[] | null =>
    Array.isArray(list) && list.every((x) => isObject(x) && typeof x.id === 'number' && valid(x)) ? (list as T[]) : null;
  const text = (x: unknown) => typeof x === 'string';
  base.transactions =
    rows<Transaction>(saved.transactions, (x) => (x.kind === 'in' || x.kind === 'out') && text(x.date) && text(x.amount)) ??
    base.transactions;
  base.payments = rows<PaymentGroup>(saved.payments, (x) => text(x.count) && text(x.amount)) ?? base.payments;
  return base;
}

const modeFromHash = (): ModeId | null => {
  const id = location.hash.slice(1) as ModeId;
  return MODE_IDS.includes(id) ? id : null;
};

function load(): AppState {
  let json: string | null = null;
  try {
    json = localStorage.getItem(STORAGE_KEY);
  } catch {
    // حافظه مرورگر بسته است؛ برنامه بدون ذخیره کار می‌کند
  }
  const state = restore(json);
  return { ...state, mode: modeFromHash() ?? state.mode };
}

export function useAppState() {
  const [state, setState] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // مثل بالا
    }
  }, [state]);

  useEffect(() => {
    if (modeFromHash() !== state.mode) history.replaceState(null, '', `#${state.mode}`);
    const onHash = () => {
      const mode = modeFromHash();
      if (mode) setState((s) => ({ ...s, mode }));
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [state.mode]);

  return [state, setState] as const;
}
