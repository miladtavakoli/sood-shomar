import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react';
import { clean, show, type InputType } from '../lib/numbers';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  kind: InputType;
  raw: string;
  onRaw: (raw: string) => void;
};

const KEYBOARD = { money: 'numeric', int: 'numeric', rate: 'decimal', dec: 'decimal', date: 'text' } as const;

export function NumberInput({ kind, raw, onRaw, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const fromEnd = useRef<number | null>(null);

  // جداکننده هزارگان طول متن را عوض می‌کند؛ مکان‌نما نسبت به انتهای متن ثابت می‌ماند
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fromEnd.current === null) return;
    const position = Math.max(0, el.value.length - fromEnd.current);
    el.setSelectionRange(position, position);
    fromEnd.current = null;
  });

  return (
    <input
      {...rest}
      ref={ref}
      type="text"
      dir="ltr"
      autoComplete="off"
      inputMode={KEYBOARD[kind]}
      value={show(kind, raw)}
      onChange={(e) => {
        fromEnd.current = e.target.value.length - (e.target.selectionStart ?? e.target.value.length);
        onRaw(clean(kind, e.target.value));
      }}
    />
  );
}
