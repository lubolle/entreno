import { useState, type InputHTMLAttributes } from 'react';

/** "7,5" o "7.5" → 7.5; vacío o inválido → undefined. */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '' || t === '.') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** 7.5 → "7,5" (coma decimal, sin redondear). */
export const formatDecimal = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

/** Deja solo dígitos y un separador decimal (coma o punto). */
export const sanitizeDecimal = (text: string, integer = false) => {
  const digits = text.replace(integer ? /[^\d]/g : /[^\d.,]/g, '');
  const sep = digits.search(/[.,]/);
  return sep < 0 ? digits : digits.slice(0, sep + 1) + digits.slice(sep + 1).replace(/[.,]/g, '');
};

type DecimalInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Solo enteros (reps, segundos): teclado numérico sin separador. */
  integer?: boolean;
};

/**
 * Campo numérico que acepta coma decimal. `type="number"` en Safari de iOS descarta "7,5"
 * (el teclado con región en español muestra coma), así que se usa texto con `inputMode`.
 */
export function DecimalInput({ value, onChange, integer = false, className = 'input', ...rest }: DecimalInputProps) {
  const [text, setText] = useState(() => formatDecimal(value));
  // Si el valor cambia desde afuera (chips de pesas, ±), se muestra el nuevo; mientras se escribe "7," se conserva el texto.
  const shown = parseDecimal(text) === value ? text : formatDecimal(value);

  return (
    <input
      {...rest}
      className={className}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={shown}
      onChange={(e) => {
        const next = sanitizeDecimal(e.target.value, integer);
        setText(next);
        onChange(parseDecimal(next));
      }}
    />
  );
}
