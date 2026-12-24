interface Props {
  label: string;
  options: readonly (readonly [value: string, label: string])[];
  value: string;
  onPick: (value: string) => void;
  round?: boolean;
}

export function Choice({ label, options, value, onPick, round }: Props) {
  return (
    <div role="group" aria-label={label} className={round ? 'choice round' : 'choice'}>
      {options.map(([option, text]) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onPick(option)}>
          {text}
        </button>
      ))}
    </div>
  );
}
