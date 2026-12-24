import type { Result } from '../present';
import { ChartView } from './ChartView';
import { CopyButton } from './CopyButton';

/** نقش گره؛ فقط تزئینی */
function Girih() {
  return (
    <svg className="girih" aria-hidden="true">
      <defs>
        <pattern id="girih" width="96" height="96" patternUnits="userSpaceOnUse">
          <rect x="24" y="24" width="48" height="48" />
          <rect x="24" y="24" width="48" height="48" transform="rotate(45 48 48)" />
          <path d="M48 0v14M48 82v14M0 48h14M82 48h14M24 24L0 0M72 24L96 0M24 72L0 96M72 72L96 96" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#girih)" stroke="none" />
    </svg>
  );
}

export function ResultPanel({ title, result }: { title: string; result: Result }) {
  const summary = [title, `${result.label}: ${result.big} ${result.unit}`.trim(), ...result.stats.map(([k, v]) => `${k}: ${v}`)];
  return (
    <section aria-label="نتیجه" className={result.loss ? 'result loss' : 'result'}>
      <Girih />
      <div className="headline">
        <div aria-live="polite">
          <div className="soft">{result.label}</div>
          <div className="figure">
            <strong>{result.big}</strong>
            <span className="soft">{result.unit}</span>
          </div>
          <div className="soft small">{result.sub}</div>
        </div>
        <CopyButton text={summary.join('\n')} />
      </div>
      <figure>
        <figcaption>
          {result.legend.map((k) => (
            <span key={k.text} className={`key ${k.color}`}>
              {k.text}
            </span>
          ))}
        </figcaption>
        <ChartView chart={result.chart} label={result.chartLabel} />
      </figure>
      <dl>
        {result.stats.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
