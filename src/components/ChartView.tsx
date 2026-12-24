import { num } from '../lib/numbers';
import type { Bar, Chart } from '../present';

export function ChartView({ chart, label }: { chart: Chart; label: string }) {
  if (chart.kind === 'area') return <Area chart={chart} label={label} />;
  return <Bars bars={chart.bars} look={chart.look} label={label} />;
}

/** زمان مثل متن فارسی از راست به چپ جلو می‌رود. */
function Area({ chart, label }: { chart: Extract<Chart, { kind: 'area' }>; label: string }) {
  const { points, tick } = chart;
  const last = points.length - 1;
  if (last < 1) return <div className="chart-empty" />;
  const max = Math.max(...points.map((p) => p.base + p.interest)) || 1;
  const line = (value: (p: (typeof points)[number]) => number) =>
    points
      .map((p, i) => `${i ? 'L' : 'M'}${(100 - (i / last) * 100).toFixed(2)} ${(100 - (value(p) / max) * 100).toFixed(2)}`)
      .join('');
  const total = line((p) => p.base + p.interest);
  const floor = 'L0 100L100 100Z';
  const parts = [6, 5, 4, 3, 2].find((n) => last % n === 0) ?? 1;
  return (
    <div className="area">
      <svg role="img" aria-label={label} viewBox="0 0 100 100" preserveAspectRatio="none">
        <path className="grid" d="M0 25H100M0 50H100M0 75H100M0 100H100" />
        <path className="interest" d={total + floor} />
        <path className="base" d={line((p) => p.base) + floor} />
        <path className="edge" d={total} />
      </svg>
      <div className="ticks">
        {Array.from({ length: parts + 1 }, (_, i) => (
          <span key={i}>{i ? `${tick} ${num((i * last) / parts)}` : 'شروع'}</span>
        ))}
      </div>
    </div>
  );
}

function Bars({ bars, look, label }: { bars: Bar[]; look: string; label: string }) {
  const max = Math.max(0, ...bars.map((b) => b.base + b.interest)) || 1;
  const every = Math.ceil(bars.length / 12);
  return (
    <div role="img" aria-label={label} className={`bars ${look}${bars.length > 6 ? ' dense' : ''}`}>
      {bars.map((b, i) => (
        <div key={i} className="bar" style={{ flexGrow: b.width }}>
          <div className="stack">
            <span className="top">{b.top}</span>
            {b.interest > 0 && <div className="interest" style={{ flexBasis: `${(b.interest / max) * 100}%` }} />}
            <div className="base" style={{ flexBasis: `${(b.base / max) * 100}%` }} />
          </div>
          <span className="name">{(i + 1) % every ? '' : b.label}</span>
        </div>
      ))}
    </div>
  );
}
