import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { DecimalInput, parseDecimal, sanitizeDecimal } from './DecimalInput';

describe('parseDecimal / sanitizeDecimal', () => {
  it('acepta coma o punto', () => {
    expect(parseDecimal('7,5')).toBe(7.5);
    expect(parseDecimal('7.5')).toBe(7.5);
    expect(parseDecimal('7,')).toBe(7);
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal(',')).toBeUndefined();
  });

  it('deja dígitos y un solo separador', () => {
    expect(sanitizeDecimal('7,5,2')).toBe('7,52');
    expect(sanitizeDecimal('a12.5kg')).toBe('12.5');
    expect(sanitizeDecimal('7,5', true)).toBe('75');
  });
});

function Harness({ initial }: { initial?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DecimalInput aria-label="kg" value={value} onChange={setValue} />
      <output>{String(value)}</output>
      <button onClick={() => setValue(16)}>16</button>
    </>
  );
}

describe('DecimalInput', () => {
  it('permite escribir 7,5 paso a paso sin perder la coma', () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'kg' });
    expect(input).toHaveAttribute('inputmode', 'decimal');
    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.change(input, { target: { value: '7,' } });
    expect(input).toHaveValue('7,');
    fireEvent.change(input, { target: { value: '7,5' } });
    expect(input).toHaveValue('7,5');
    expect(screen.getByRole('status')).toHaveTextContent('7.5');
  });

  it('muestra con coma y refleja cambios externos', () => {
    render(<Harness initial={12.5} />);
    const input = screen.getByRole('textbox', { name: 'kg' });
    expect(input).toHaveValue('12,5');
    fireEvent.click(screen.getByRole('button', { name: '16' }));
    expect(input).toHaveValue('16');
  });
});
