import type { CSSProperties } from 'react';
import { num, spell } from '../lib/numbers';
import type { Field } from '../modes';
import { Choice } from './Choice';
import { NumberInput } from './NumberInput';

interface Props {
  id: string;
  field: Field;
  value: string;
  currency: string;
  error?: string;
  onChange: (value: string) => void;
}

export function FieldRow({ id, field, value, currency, error, onChange }: Props) {
  const { type, label, slider, limit } = field;
  const className = field.half ? 'field half' : 'field';
  if (type === 'choice') {
    return (
      <div className={className}>
        <span className="label">{label}</span>
        <Choice label={label} options={field.options ?? []} value={value} onPick={onChange} />
      </div>
    );
  }
  const amount = Number(value) || 0;
  const hint =
    error ??
    (type === 'money'
      ? `${spell(amount)} ${currency}`
      : limit !== undefined && amount > limit
        ? `حداکثر ${num(limit)} ${field.unit} حساب می‌شود`
        : '');
  const unit = type === 'money' ? currency : field.unit;
  const at = slider && Math.min(slider.max, Math.max(slider.min, amount));
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className={error ? 'box bad' : 'box'}>
        <NumberInput
          id={id}
          kind={type}
          raw={value}
          onRaw={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {slider && at !== undefined && (
        <input
          type="range"
          aria-label={label}
          {...slider}
          value={at}
          onChange={(e) => onChange(e.target.value)}
          style={{ '--fill': `${((at - slider.min) / (slider.max - slider.min)) * 100}%` } as CSSProperties}
        />
      )}
      {hint && (
        <span id={`${id}-hint`} className={error ? 'hint error' : 'hint'}>
          {hint}
        </span>
      )}
    </div>
  );
}
