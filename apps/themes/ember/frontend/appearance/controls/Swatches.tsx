interface SwatchesProps {
  colors: readonly (readonly [name: string, color: string])[];
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}

export default function Swatches({ colors, value, onChange, disabled }: SwatchesProps) {
  return (
    <div className='zx-swatches'>
      {colors.map(([name, color]) => (
        <button
          key={color}
          type='button'
          title={name}
          aria-label={name}
          aria-pressed={value.toUpperCase() === color.toUpperCase()}
          disabled={disabled}
          style={{ '--swatch': color } as React.CSSProperties}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}
