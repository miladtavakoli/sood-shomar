import { parseJalali } from '../lib/jalali';
import { nextId, type PaymentGroup, type Transaction } from '../state';
import { NumberInput } from './NumberInput';

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="remove" aria-label="حذف این ردیف" onClick={onClick}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18">
        <path d="M4 4l10 10M14 4L4 14" />
      </svg>
    </button>
  );
}

interface ListProps<T> {
  items: T[];
  onChange: (items: T[]) => void;
}

const patchIn = <T extends { id: number }>(items: T[], id: number, patch: Partial<T>) =>
  items.map((x) => (x.id === id ? { ...x, ...patch } : x));

export function Transactions({ items, onChange, from, to }: ListProps<Transaction> & { from: string; to: string }) {
  const start = parseJalali(from);
  const end = parseJalali(to);
  const problem = (x: Transaction) => {
    const date = parseJalali(x.date);
    if (!date) return 'تاریخ را مثل ۱۴۰۵/۰۸/۱۰ بنویسید';
    if (start && end && (date.day < start.day || date.day >= end.day)) return 'بیرون از بازه است و حساب نمی‌شود';
    return '';
  };
  return (
    <div className="list">
      <h2 className="label">واریز و برداشت‌ها</h2>
      {items.map((x) => {
        const kind = x.kind === 'in' ? 'واریز' : 'برداشت';
        return (
          <div key={x.id}>
            <div className="row">
              <button
                type="button"
                className={`kind ${x.kind}`}
                aria-label={`${kind}، تغییر نوع`}
                onClick={() => onChange(patchIn(items, x.id, { kind: x.kind === 'in' ? 'out' : 'in' }))}
              >
                {kind}
              </button>
              <NumberInput
                kind="date"
                className="date"
                aria-label="تاریخ"
                raw={x.date}
                onRaw={(date) => onChange(patchIn(items, x.id, { date }))}
              />
              <NumberInput
                kind="money"
                className="amount"
                aria-label="مبلغ"
                raw={x.amount}
                onRaw={(amount) => onChange(patchIn(items, x.id, { amount }))}
              />
              <RemoveButton onClick={() => onChange(items.filter((y) => y.id !== x.id))} />
            </div>
            {problem(x) && <span className="hint error">{problem(x)}</span>}
          </div>
        );
      })}
      <button
        type="button"
        className="add"
        onClick={() => onChange([...items, { id: nextId(items), kind: 'in', date: from, amount: '' }])}
      >
        افزودن تراکنش
      </button>
    </div>
  );
}

export function Payments({ items, onChange }: ListProps<PaymentGroup>) {
  return (
    <div className="list">
      <h2 className="label">قسط‌ها به ترتیب پرداخت</h2>
      {items.map((x) => (
        <div key={x.id} className="row">
          <NumberInput
            kind="int"
            className="count"
            aria-label="تعداد قسط"
            raw={x.count}
            onRaw={(count) => onChange(patchIn(items, x.id, { count: count.slice(0, 3) }))}
          />
          <span className="unit">قسطِ</span>
          <NumberInput
            kind="money"
            className="amount"
            aria-label="مبلغ هر قسط"
            raw={x.amount}
            onRaw={(amount) => onChange(patchIn(items, x.id, { amount }))}
          />
          <RemoveButton onClick={() => onChange(items.filter((y) => y.id !== x.id))} />
        </div>
      ))}
      <button
        type="button"
        className="add"
        onClick={() => onChange([...items, { id: nextId(items), count: '12', amount: items.at(-1)?.amount ?? '' }])}
      >
        افزودن گروه قسط
      </button>
    </div>
  );
}
