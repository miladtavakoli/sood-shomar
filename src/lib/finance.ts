/** محاسبات خالص مالی. نرخ‌ها کسری‌اند (۰٫۲۳ یعنی ۲۳٪) و چیزی گرد نمی‌شود. */

export interface Movement {
  day: number;
  /** واریز مثبت، برداشت منفی */
  amount: number;
}

export interface DailySegment {
  from: number;
  to: number;
  days: number;
  balance: number;
  interest: number;
}

export function dailyInterest(opts: {
  principal: number;
  rate: number;
  from: number;
  to: number;
  basis: number;
  movements: Movement[];
}) {
  const { principal, rate, from, to, basis } = opts;
  const segments: DailySegment[] = [];
  let balance = principal;
  let overdrawn = false;
  let cursor = from;
  const closeAt = (day: number) => {
    const days = day - cursor;
    if (days > 0) {
      const base = Math.max(0, balance);
      segments.push({ from: cursor, to: day, days, balance: base, interest: (base * rate * days) / basis });
    }
    cursor = day;
  };
  const inRange = opts.movements
    .filter((m) => m.amount && m.day >= from && m.day < to)
    .sort((a, b) => a.day - b.day);
  inRange.forEach((m, index) => {
    closeAt(m.day);
    balance += m.amount;
    // ترتیب واریز و برداشت یک روز مهم نیست؛ مانده آخر همان روز ملاک است
    if (balance < 0 && inRange[index + 1]?.day !== m.day) overdrawn = true;
  });
  closeAt(to);

  const days = Math.max(0, to - from);
  const interest = segments.reduce((sum, s) => sum + s.interest, 0);
  const weighted = segments.reduce((sum, s) => sum + s.balance * s.days, 0);
  return {
    segments,
    days,
    interest,
    overdrawn,
    averageBalance: days ? weighted / days : 0,
    closing: Math.max(0, balance) + interest,
  };
}

export const effectiveRate = (nominal: number, perYear: number) => Math.pow(1 + nominal / perYear, perYear) - 1;

export const realRate = (effective: number, inflation: number) => (1 + effective) / (1 + inflation) - 1;

export interface GrowthPoint {
  month: number;
  paidIn: number;
  balance: number;
}

/** واریز ماهانه در پایان هر ماه اضافه می‌شود. */
export function compoundGrowth(opts: {
  principal: number;
  monthly: number;
  rate: number;
  months: number;
  perYear: number;
}): GrowthPoint[] {
  const growth = Math.pow(1 + opts.rate / opts.perYear, opts.perYear / 12);
  const points: GrowthPoint[] = [{ month: 0, paidIn: opts.principal, balance: opts.principal }];
  for (let month = 1; month <= opts.months; month++) {
    const last = points[month - 1];
    points.push({ month, paidIn: last.paidIn + opts.monthly, balance: last.balance * growth + opts.monthly });
  }
  return points;
}

export function trade(opts: {
  buy: number;
  sell: number;
  quantity: number;
  buyFee: number;
  sellFee: number;
  days: number;
  bankRate: number;
}) {
  const cost = opts.buy * opts.quantity * (1 + opts.buyFee);
  const proceedsAt = (price: number) => price * opts.quantity * (1 - opts.sellFee);
  const proceeds = proceedsAt(opts.sell);
  const profit = proceeds - cost;
  const returnOn = (amount: number) => (cost ? amount / cost : 0);
  return {
    cost,
    proceeds,
    profit,
    proceedsAt,
    returnOn,
    annualReturn: opts.days ? (returnOn(profit) * 365) / opts.days : null,
    breakEven: opts.sellFee < 1 ? (opts.buy * (1 + opts.buyFee)) / (1 - opts.sellFee) : null,
    bankInterest: (cost * opts.bankRate * opts.days) / 365,
  };
}

export function levelPayment(principal: number, monthlyRate: number, count: number): number {
  if (count <= 0) return 0;
  return monthlyRate ? (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -count)) : principal / count;
}

/** قسط هر سال به نسبت raise از سال قبل بیشتر است و وام با قسط آخر صفر می‌شود. */
export function stepPayments(principal: number, monthlyRate: number, count: number, raise: number): number[] {
  const weights = Array.from({ length: count }, (_, t) => Math.pow(1 + raise, Math.floor(t / 12)));
  const factor = weights.reduce((sum, w, t) => sum + w / Math.pow(1 + monthlyRate, t + 1), 0);
  return weights.map((w) => (principal / factor) * w);
}

/** سود ماه‌های تنفس بدون پرداخت، ساده حساب و به اصل اضافه می‌شود. */
export function gracePayments(
  principal: number,
  monthlyRate: number,
  count: number,
  grace: number,
  interestOnly: boolean,
): number[] {
  const base = interestOnly ? principal : principal * (1 + monthlyRate * grace);
  const payment = levelPayment(base, monthlyRate, count - grace);
  const during = interestOnly ? principal * monthlyRate : 0;
  return Array.from({ length: count }, (_, t) => (t < grace ? during : payment));
}

/** نرخ هر دوره که ارزش امروز قسط‌ها را با اصل وام برابر می‌کند؛ اگر جمع قسط‌ها کمتر از وام باشد null. */
export function impliedRate(principal: number, payments: number[]): number | null {
  const total = payments.reduce((sum, p) => sum + p, 0);
  if (principal <= 0 || total < principal) return null;
  const presentValue = (rate: number) => payments.reduce((sum, p, t) => sum + p / Math.pow(1 + rate, t + 1), 0);
  let low = 0;
  let high = 1;
  while (presentValue(high) > principal && high < 1e6) high *= 2;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (presentValue(middle) > principal) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** نرخ وام از روی مبلغ دریافتی و قسط‌های برابر. interval فاصله قسط‌ها به ماه است. */
export function loanCost(opts: { principal: number; payment: number; count: number; interval: number; fee: number }) {
  const received = opts.principal * (1 - opts.fee);
  const totalPaid = opts.payment * opts.count;
  const perPeriod = impliedRate(received, Array<number>(opts.count).fill(opts.payment));
  return {
    received,
    totalPaid,
    cost: totalPaid - received,
    perPeriod,
    perYear: perPeriod === null ? null : (perPeriod * 12) / opts.interval,
  };
}

export interface LoanPeriod {
  from: number;
  to: number;
  payment: number;
  interest: number;
  balance: number;
}

/**
 * جدول بازپرداخت. وام تا ۲۴ ماه ماه‌به‌ماه است؛ بلندتر از آن سال‌به‌سال،
 * با یک ردیف تازه هر جا مبلغ قسط عوض شود.
 */
export function loanSchedule(principal: number, monthlyRate: number, payments: number[], unpaidGrace = 0) {
  const periods: LoanPeriod[] = [];
  let balance = principal;
  let from = 1;
  let interest = 0;
  let debtGrows = false;
  payments.forEach((payment, t) => {
    const charge = t < unpaidGrace ? principal * monthlyRate : balance * monthlyRate;
    interest += charge;
    balance += charge - payment;
    if (t >= unpaidGrace && payment < charge - 1) debtGrows = true;
    const month = t + 1;
    const next = payments[t + 1];
    const changes = next === undefined || Math.abs(next - payment) > 0.5;
    if (changes || payments.length <= 24 || month % 12 === 0) {
      periods.push({ from, to: month, payment, interest, balance: Math.abs(balance) < 1 ? 0 : balance });
      from = month + 1;
      interest = 0;
    }
  });
  const totalPaid = payments.reduce((sum, p) => sum + p, 0);
  return { periods, totalPaid, totalInterest: Math.max(0, totalPaid - principal), debtGrows };
}
