import { useLayoutEffect, useMemo, useRef } from 'react';
import { Choice } from './components/Choice';
import { FieldRow } from './components/FieldRow';
import { Payments, Transactions } from './components/Lists';
import { ResultPanel } from './components/ResultPanel';
import { parseJalali } from './lib/jalali';
import { MODE_IDS, MODES, type Field, type LoanKind, type ModeId } from './modes';
import { present } from './present';
import { initialState, useAppState, withUnit, type Unit } from './state';

const UNITS = [
  ['تومان', 'تومان'],
  ['ریال', 'ریال'],
] as const;

function Tabs({ mode, onPick }: { mode: ModeId; onPick: (mode: ModeId) => void }) {
  const nav = useRef<HTMLElement>(null);
  // در موبایل نوار افقی پیمایش می‌شود؛ گزینه فعال وسط نوار می‌آید
  useLayoutEffect(() => {
    const active = nav.current?.querySelector('[aria-pressed="true"]');
    if (!nav.current || !active) return;
    const outer = nav.current.getBoundingClientRect();
    const inner = active.getBoundingClientRect();
    nav.current.scrollLeft += inner.left + inner.width / 2 - outer.left - outer.width / 2;
  }, [mode]);
  return (
    <nav ref={nav} className="tabs card" aria-label="نوع محاسبه">
      <div>
        {MODE_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={id === mode} onClick={() => onPick(id)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
              <path d={MODES[id].icon} />
            </svg>
            {MODES[id].name}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function App() {
  const [state, setState] = useAppState();
  const { mode, unit } = state;
  const values = state.values[mode];
  const result = useMemo(() => present(state), [state]);
  const isVisible = (f: Field) => !f.loanKinds || f.loanKinds.includes(values.kind as LoanKind);

  const setValue = (key: string, value: string) =>
    setState((s) => ({ ...s, values: { ...s.values, [mode]: { ...s.values[mode], [key]: value } } }));

  const errorOf = (f: Field): string | undefined => {
    if (f.type !== 'date') return undefined;
    const date = parseJalali(values[f.key]);
    if (!date) return 'مثل ۱۴۰۵/۰۷/۰۱ بنویسید';
    const from = parseJalali(values.from);
    return f.key === 'to' && from && date.day <= from.day ? 'باید بعد از تاریخ شروع باشد' : undefined;
  };

  return (
    <div className="page">
      <header>
        <div className="brand">
          <img src="/favicon.svg" alt="" width="44" height="44" />
          <h1>سودشمار</h1>
        </div>
        <Choice round label="واحد پول" options={UNITS} value={unit} onPick={(u) => setState((s) => withUnit(s, u as Unit))} />
      </header>

      <Tabs mode={mode} onPick={(id) => setState((s) => ({ ...s, mode: id }))} />

      <main>
        <section aria-label="ورودی‌ها" className="inputs card">
          <p className="about">{MODES[mode].about}</p>
          <div className="fields">
            {MODES[mode].fields.filter(isVisible).map((f) => (
              <FieldRow
                key={`${mode}-${f.key}`}
                id={`${mode}-${f.key}`}
                field={f}
                value={values[f.key]}
                currency={unit}
                error={errorOf(f)}
                onChange={(value) => setValue(f.key, value)}
              />
            ))}
          </div>
          {mode === 'daily' && (
            <Transactions
              items={state.transactions}
              from={values.from}
              to={values.to}
              onChange={(transactions) => setState((s) => ({ ...s, transactions }))}
            />
          )}
          {mode === 'loan' && values.kind === 'custom' && (
            <Payments items={state.payments} onChange={(payments) => setState((s) => ({ ...s, payments }))} />
          )}
          <div className="method">
            <strong>روش محاسبه</strong>
            {result.formula}
          </div>
        </section>
        <ResultPanel title={MODES[mode].name} result={result} />
      </main>

      <section className="details card">
        <h2>{result.tableTitle}</h2>
        <table>
          <thead>
            <tr>
              {result.head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map(([name, ...cells], i) => (
              <tr key={i}>
                <th scope="row">{name}</th>
                {cells.map((cell, c) => (
                  <td key={c} data-label={result.head[c + 1]}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <footer>
        <p>نتیجه‌ها تقریبی‌اند؛ بانک‌ها ممکن است روش گرد کردن یا مبنای روز متفاوتی داشته باشند. عددها فقط در مرورگر شما ذخیره می‌شوند.</p>
        <button type="button" onClick={() => setState({ ...initialState(), mode })}>
          برگشت به عددهای نمونه
        </button>
      </footer>
    </div>
  );
}
