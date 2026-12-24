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
  type LoanPeriod,
} from './lib/finance';
import { parseJalali } from './lib/jalali';
import { num, pct, short, spell } from './lib/numbers';
import { FREQUENCIES, INTERVALS, MODES } from './modes';
import type { AppState } from './state';

export interface Bar {
  base: number;
  interest: number;
  /** سهم پهنا */
  width: number;
  label: string;
  top: string;
}

export type Chart =
  | { kind: 'area'; points: { base: number; interest: number }[]; tick: string }
  | { kind: 'bars'; bars: Bar[]; look: 'steps' | 'columns' | 'periods' };

export interface Result {
  label: string;
  big: string;
  unit: string;
  sub: string;
  loss?: boolean;
  stats: [string, string][];
  legend: { color: 'base' | 'interest'; text: string }[];
  chartLabel: string;
  chart: Chart;
  formula: string;
  tableTitle: string;
  head: [string, string, string, string];
  rows: [string, string, string, string][];
}

type Inputs = Record<string, number>;

const legend = (base: string, interest: string): Result['legend'] => [
  { color: 'base', text: base },
  { color: 'interest', text: interest },
];

/** ماه‌هایی که در جدول می‌آیند: تا ۲۴ ماه همه، بعد از آن پایان هر سال و ماه آخر. */
function milestones(months: number): number[] {
  const step = months > 24 ? 12 : 1;
  const list: number[] = [];
  for (let m = step; m < months; m += step) list.push(m);
  if (months) list.push(months);
  return list;
}

const monthLabel = (month: number, total: number) =>
  total > 24 && month % 12 === 0 ? `سال ${num(month / 12)}` : `ماه ${num(month)}`;

function readInputs(state: AppState): Inputs {
  const raw = state.values[state.mode];
  const inputs: Inputs = {};
  for (const f of MODES[state.mode].fields) inputs[f.key] = Math.min(Number(raw[f.key]) || 0, f.limit ?? Infinity);
  return inputs;
}

export function present(state: AppState): Result {
  const inputs = readInputs(state);
  switch (state.mode) {
    case 'daily':
      return presentDaily(state, inputs);
    case 'simple':
      return presentSimple(state, inputs);
    case 'compound':
      return presentCompound(state, inputs);
    case 'yearly':
      return presentYearly(state, inputs);
    case 'trade':
      return presentTrade(state, inputs);
    case 'loan':
      return presentLoan(state, inputs);
    case 'loanRate':
      return presentLoanRate(state, inputs);
  }
}

function presentDaily(state: AppState, v: Inputs): Result {
  const from = parseJalali(state.values.daily.from);
  const to = parseJalali(state.values.daily.to);
  const valid = from && to && to.day > from.day;
  const dates = new Map<number, string>();
  if (from) dates.set(from.day, from.text);
  const movements = state.transactions.flatMap((x) => {
    const date = parseJalali(x.date);
    if (!date) return [];
    dates.set(date.day, date.text);
    return [{ day: date.day, amount: (x.kind === 'out' ? -1 : 1) * Number(x.amount) }];
  });
  const r = dailyInterest({
    principal: v.principal,
    rate: v.rate / 100,
    from: valid ? from.day : 0,
    to: valid ? to.day : 0,
    basis: v.basis,
    movements: valid ? movements : [],
  });
  const sub = !valid
    ? 'تاریخ شروع و پایان را درست وارد کنید؛ پایان باید بعد از شروع باشد.'
    : r.overdrawn
      ? 'برداشت از مانده بیشتر شده؛ برای آن روزها سودی حساب نشد.'
      : `برای ${num(r.days)} روز، از ${from.text} تا ${to.text}`;
  return {
    label: 'سود روزشمار دوره',
    big: num(r.interest),
    unit: state.unit,
    sub,
    stats: [
      ['میانگین سود هر روز', num(r.days ? r.interest / r.days : 0)],
      ['میانگین مانده', num(r.averageBalance)],
      ['مانده پایانی با سود', num(r.closing)],
    ],
    legend: [{ color: 'base', text: 'مانده حساب؛ پهنای هر ستون تعداد روزهای آن است' }],
    chartLabel: 'نمودار مانده حساب در طول دوره',
    chart: {
      kind: 'bars',
      look: 'steps',
      bars: r.segments.map((s) => ({
        base: s.balance,
        interest: 0,
        width: s.days,
        label: s.days / r.days > 0.12 ? `${num(s.days)} روز` : '',
        top: s.days / r.days > 0.2 ? short(s.balance) : '',
      })),
    },
    formula: `سود هر روز = مانده همان روز × نرخ سالانه ÷ ${num(v.basis)}`,
    tableTitle: 'سود هر بازه',
    head: ['از تاریخ', 'تعداد روز', 'مانده', 'سود بازه'],
    rows: r.segments.map((s) => [dates.get(s.from) ?? '', num(s.days), num(s.balance), num(s.interest)]),
  };
}

function presentSimple(state: AppState, v: Inputs): Result {
  const perMonth = (v.principal * v.rate) / 100 / 12;
  const at = milestones(v.months);
  return {
    label: 'سود ماهانه',
    big: num(perMonth),
    unit: state.unit,
    sub: `هر ماه، به مدت ${num(v.months)} ماه`,
    stats: [
      ['کل سود دوره', num(perMonth * v.months)],
      ['اصل و سود', num(v.principal + perMonth * v.months)],
      ['میانگین سود هر روز', num((v.principal * v.rate) / 100 / 365)],
    ],
    legend: legend('اصل سپرده', 'سود دریافتی تا آن ماه'),
    chartLabel: 'نمودار اصل سپرده و سود انباشته',
    chart: {
      kind: 'area',
      tick: v.months > 24 ? 'سال' : 'ماه',
      points: v.months ? [0, ...at].map((m) => ({ base: v.principal, interest: perMonth * m })) : [],
    },
    formula: 'سود ماهانه = سپرده × نرخ سالانه ÷ ۱۲',
    tableTitle: 'سود در طول سپرده',
    head: ['پایان', 'سود همان دوره', 'سود تا اینجا', 'اصل و سود'],
    rows: at.map((m, i) => [
      monthLabel(m, v.months),
      num(perMonth * (m - (at[i - 1] ?? 0))),
      num(perMonth * m),
      num(v.principal + perMonth * m),
    ]),
  };
}

function presentCompound(state: AppState, v: Inputs): Result {
  const months = v.years * 12;
  const growth = compoundGrowth({ principal: v.principal, monthly: v.monthly, rate: v.rate / 100, months, perYear: v.perYear });
  const points = milestones(months).map((m) => growth[m]);
  const end = growth[months];
  return {
    label: 'موجودی پایان دوره',
    big: num(end.balance),
    unit: state.unit,
    sub: `${spell(end.balance)} ${state.unit} بعد از ${num(v.years)} سال`,
    stats: [
      ['کل واریز شما', num(end.paidIn)],
      ['سود مرکب', num(end.balance - end.paidIn)],
      ['نرخ مؤثر سالانه', pct(effectiveRate(v.rate / 100, v.perYear) * 100)],
    ],
    legend: legend('واریز شما', 'سود مرکب'),
    chartLabel: 'نمودار رشد سرمایه با سود مرکب',
    chart: {
      kind: 'area',
      tick: months > 24 ? 'سال' : 'ماه',
      points: months ? [growth[0], ...points].map((p) => ({ base: p.paidIn, interest: p.balance - p.paidIn })) : [],
    },
    formula: 'موجودی = اصل × (۱ + نرخ ÷ دفعات)، به توان تعداد دوره‌ها؛ واریز ماهانه آخر هر ماه اضافه می‌شود.',
    tableTitle: 'رشد سرمایه',
    head: ['پایان', 'واریز تا اینجا', 'سود تا اینجا', 'موجودی'],
    rows: points.map((p) => [monthLabel(p.month, months), num(p.paidIn), num(p.balance - p.paidIn), num(p.balance)]),
  };
}

function presentYearly(state: AppState, v: Inputs): Result {
  const effective = effectiveRate(v.rate / 100, v.perYear);
  const real = realRate(effective, v.inflation / 100);
  const all = FREQUENCIES.map(([value, name]) => ({
    name,
    chosen: Number(value) === v.perYear,
    rate: effectiveRate(v.rate / 100, Number(value)),
  }));
  return {
    label: 'نرخ مؤثر سالانه',
    big: pct(effective * 100),
    unit: '',
    sub: `یک سال سود ${short(v.principal)} ${state.unit} می‌شود ${short(v.principal * effective)} ${state.unit}`,
    stats: [
      ['سود یک سال', num(v.principal * effective)],
      [real < 0 ? 'افت قدرت خرید' : 'رشد قدرت خرید', pct(Math.abs(real) * 100)],
      ['ارزش پایان سال به پول امروز', num(v.principal * (1 + real))],
    ],
    legend: [
      { color: 'interest', text: 'نرخ مؤثر انتخاب شما' },
      { color: 'base', text: 'حالت‌های دیگر' },
    ],
    chartLabel: 'مقایسه نرخ مؤثر در دوره‌های مختلف',
    chart: {
      kind: 'bars',
      look: 'columns',
      bars: all.map((x) => ({
        base: x.chosen ? 0 : x.rate,
        interest: x.chosen ? x.rate : 0,
        width: 1,
        label: x.name,
        top: pct(x.rate * 100),
      })),
    },
    formula: 'نرخ مؤثر = (۱ + نرخ اسمی ÷ دفعات) به توان دفعات، منهای ۱',
    tableTitle: 'اثر دفعات افزوده شدن سود',
    head: ['سود به اصل اضافه شود', 'نرخ مؤثر', 'سود یک سال', 'مبلغ پایان سال'],
    rows: all.map((x) => [x.name, pct(x.rate * 100), num(v.principal * x.rate), num(v.principal * (1 + x.rate))]),
  };
}

function presentTrade(state: AppState, v: Inputs): Result {
  const t = trade({
    buy: v.buy,
    sell: v.sell,
    quantity: v.quantity,
    buyFee: v.buyFee / 100,
    sellFee: v.sellFee / 100,
    days: v.days,
    bankRate: v.rate / 100,
  });
  const loss = t.profit < 0;
  const columns: [string, number, number][] = [
    ['هزینه خرید', t.cost, 0],
    ['دریافتی فروش', t.proceeds, 0],
    ['سپرده بانکی', t.cost, t.bankInterest],
  ];
  return {
    loss,
    label: loss ? 'زیان خالص' : 'سود خالص',
    big: num(Math.abs(t.profit)),
    unit: state.unit,
    sub: `بازده ${pct(t.returnOn(t.profit) * 100)} در ${num(v.days)} روز`,
    stats: [
      ['بازده سالانه‌شده (ساده)', t.annualReturn === null ? 'نامشخص' : pct(t.annualReturn * 100)],
      ['قیمت سربه‌سر هر واحد', t.breakEven === null ? 'نامشخص' : num(t.breakEven)],
      ['اختلاف با سود بانک', num(t.profit - t.bankInterest)],
    ],
    legend: legend('پول پرداختی یا دریافتی', 'سود بانک در همین مدت'),
    chartLabel: 'مقایسه هزینه خرید، دریافتی فروش و سپرده بانکی',
    chart: {
      kind: 'bars',
      look: 'columns',
      bars: columns.map(([label, base, interest]) => ({ base, interest, width: 1, label, top: short(base + interest) })),
    },
    formula: 'سود خالص = دریافتی فروش بعد از کارمزد، منهای هزینه خرید با کارمزد',
    tableTitle: 'اگر قیمت فروش تغییر کند',
    head: ['قیمت فروش هر واحد', 'دریافتی خالص', 'بازده', 'سود یا زیان'],
    rows: [-20, -10, 0, 10, 20].map((change) => {
      const price = v.sell * (1 + change / 100);
      const profit = t.proceedsAt(price) - t.cost;
      const note = change ? `${num(Math.abs(change))}٪ ${change < 0 ? 'کمتر' : 'بیشتر'}` : 'فعلی';
      return [`${num(price)} (${note})`, num(t.proceedsAt(price)), pct(t.returnOn(profit) * 100), num(profit)];
    }),
  };
}

interface LoanPlan {
  payments: number[];
  monthlyRate: number;
  unpaidGrace?: number;
  label: string;
  big: string;
  unit: string;
  sub: string;
  third: [string, string];
  formula: string;
  invalid?: boolean;
}

function planLoan(state: AppState, v: Inputs): LoanPlan {
  const { principal, months } = v;
  const monthlyRate = v.rate / 1200;
  const unit = state.unit;
  switch (state.values.loan.kind) {
    case 'custom': {
      const payments = state.payments
        .flatMap((g) => Array<number>(Math.min(Number(g.count) || 0, 480)).fill(Number(g.amount) || 0))
        .slice(0, 480);
      const implied = impliedRate(principal, payments);
      const low = payments.length ? Math.min(...payments) : 0;
      const high = payments.length ? Math.max(...payments) : 0;
      const problem = principal ? 'جمع قسط‌ها از مبلغ وام کمتر است.' : 'مبلغ وام را وارد کنید.';
      const range = low === high ? 'قسط برابر' : `قسط ماهانه، از ${short(low)} تا ${short(high)} ${unit}`;
      return {
        payments,
        monthlyRate: implied ?? 0,
        label: 'نرخ سود واقعی این وام',
        big: implied === null ? '—' : pct(implied * 1200),
        unit: implied === null ? '' : 'در سال',
        sub: implied === null ? problem : `${num(payments.length)} ${range}`,
        third: ['تعداد اقساط', num(payments.length)],
        formula: 'نرخی پیدا می‌شود که ارزش امروز همه قسط‌ها دقیقاً برابر مبلغ وام شود.',
        invalid: implied === null,
      };
    }
    case 'step': {
      const payments = stepPayments(principal, monthlyRate, months, v.raise / 100);
      return {
        payments,
        monthlyRate,
        label: 'قسط ماهانه سال اول',
        big: num(payments[0] ?? 0),
        unit,
        sub: `هر سال ${pct(v.raise)} بیشتر می‌شود`,
        third: ['قسط سال آخر', num(payments[months - 1] ?? 0)],
        formula: 'قسط سال اول طوری حساب می‌شود که با افزایش سالانه، بدهی با قسط آخر دقیقاً صفر شود.',
      };
    }
    case 'grace': {
      const interestOnly = state.values.loan.duringGrace === 'interest';
      const grace = Math.min(v.grace, Math.max(0, months - 1));
      const payments = gracePayments(principal, monthlyRate, months, grace, interestOnly);
      return {
        payments,
        monthlyRate,
        unpaidGrace: interestOnly ? 0 : grace,
        label: 'قسط ماهانه بعد از تنفس',
        big: num(payments[months - 1] ?? 0),
        unit,
        sub: `${num(grace)} ماه تنفس، بعد ${num(months - grace)} قسط برابر`,
        third: ['پرداخت ماهانه در تنفس', num(grace ? payments[0] : 0)],
        formula: interestOnly
          ? 'در دوره تنفس فقط سود ماهانه پرداخت می‌شود و اصل وام ثابت می‌ماند.'
          : 'سود ماه‌های تنفس به‌صورت ساده حساب و به اصل وام اضافه می‌شود؛ بعد قسط‌ها برابرند.',
      };
    }
    default: {
      const payment = levelPayment(principal, monthlyRate, months);
      return {
        payments: Array<number>(months).fill(payment),
        monthlyRate,
        label: 'قسط ماهانه',
        big: num(payment),
        unit,
        sub: `${num(months)} قسط برابر`,
        third: ['سود به نسبت اصل وام', pct(principal && months ? ((payment * months) / principal - 1) * 100 : 0)],
        formula: 'قسط = وام × نرخ ماهانه ÷ (۱ منهای (۱ + نرخ ماهانه) به توان منفی تعداد اقساط)',
      };
    }
  }
}

function periodBars(periods: LoanPeriod[], total: number): Bar[] {
  const few = periods.length < 7;
  return periods.map((p) => {
    const length = p.to - p.from + 1;
    const interest = Math.min(p.payment, p.interest / length);
    return {
      base: p.payment - interest,
      interest,
      width: length,
      label: total > 24 && few ? `${num(p.from)}–${num(p.to)}` : num(p.to),
      top: few ? short(p.payment) : '',
    };
  });
}

function presentLoan(state: AppState, v: Inputs): Result {
  const plan = planLoan(state, v);
  const { periods, totalPaid, totalInterest, debtGrows } = loanSchedule(
    v.principal,
    plan.monthlyRate,
    plan.payments,
    plan.unpaidGrace,
  );
  const warning = '؛ قسط‌های اول از سود ماهانه کمترند و بدهی موقتاً بیشتر می‌شود.';
  return {
    label: plan.label,
    big: plan.big,
    unit: plan.unit,
    sub: plan.sub + (debtGrows && !plan.invalid ? warning : ''),
    stats: [['کل سود وام', num(totalInterest)], ['کل بازپرداخت', num(totalPaid)], plan.third],
    legend: legend('سهم اصل در قسط ماهانه', 'سهم سود'),
    chartLabel: 'نمودار مبلغ قسط ماهانه و سهم اصل و سود در آن',
    chart: {
      kind: 'bars',
      look: 'periods',
      bars: periodBars(periods, plan.payments.length),
    },
    formula: plan.formula,
    tableTitle: 'جدول بازپرداخت',
    head: ['دوره', 'قسط ماهانه', 'سود این دوره', 'مانده بدهی'],
    rows: periods.map((p) => [
      p.from === p.to ? `ماه ${num(p.to)}` : `ماه ${num(p.from)} تا ${num(p.to)}`,
      num(p.payment),
      num(p.interest),
      num(Math.max(0, p.balance)),
    ]),
  };
}

function presentLoanRate(state: AppState, v: Inputs): Result {
  const byTotal = state.values.loanRate.known === 'total';
  const costFor = (count: number) =>
    loanCost({
      principal: v.principal,
      payment: byTotal ? (count ? v.total / count : 0) : v.payment,
      count,
      interval: v.interval,
      fee: v.fee / 100,
    });
  const loan = costFor(v.count);
  const payment = v.count ? loan.totalPaid / v.count : 0;
  const { periods } = loanSchedule(loan.received, loan.perPeriod ?? 0, Array<number>(v.count).fill(payment));
  const rateText = (rate: number | null) => (rate === null ? '—' : pct(rate * 100));
  const intervalName = INTERVALS.find(([value]) => Number(value) === v.interval)?.[1] ?? '';
  const months = v.count * v.interval;
  const counts = [...new Set([6, 12, 24, 36, 48, 60, v.count])].filter(Boolean).sort((a, b) => a - b);
  return {
    label: 'نرخ سود سالانه این وام',
    big: rateText(loan.perYear),
    unit: loan.perYear === null ? '' : 'در سال',
    sub:
      loan.perYear === null
        ? v.principal
          ? 'مبلغ بازپرداخت از مبلغ وام کمتر است.'
          : 'مبلغ وام را وارد کنید.'
        : `${num(v.count)} قسط ${intervalName} ${short(payment)} ${state.unit}ی، در ${num(months)} ماه`,
    stats: [
      ['سودی که می‌دهید', num(Math.max(0, loan.cost))],
      ['سود به نسبت مبلغ وام', pct(v.principal ? (Math.max(0, loan.cost) / v.principal) * 100 : 0)],
      byTotal ? ['مبلغ هر قسط', num(payment)] : ['کل بازپرداخت', num(loan.totalPaid)],
    ],
    legend: legend('سهم اصل در هر قسط', 'سهم سود'),
    chartLabel: 'نمودار سهم اصل و سود در هر قسط',
    chart: { kind: 'bars', look: 'periods', bars: periodBars(periods, v.count) },
    formula:
      'سود فقط روی بدهی باقی‌مانده حساب می‌شود. چون با هر قسط بخشی از وام را پس می‌دهید، نرخ سالانه با تقسیم ساده سود بر مبلغ وام فرق دارد.',
    tableTitle: byTotal ? 'همین بازپرداخت با تعداد اقساط دیگر' : 'همین قسط با تعداد اقساط دیگر',
    head: ['تعداد اقساط', 'مبلغ هر قسط', 'کل بازپرداخت', 'نرخ سالانه'],
    rows: counts.flatMap((count): Result['rows'] => {
      const other = costFor(count);
      if (other.perYear === null && count !== v.count) return [];
      return [[
        `${num(count)} قسط${count === v.count ? ' (انتخاب شما)' : ''}`,
        num(other.totalPaid / count),
        num(other.totalPaid),
        rateText(other.perYear),
      ]];
    }),
  };
}
