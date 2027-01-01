import React, { useState } from 'react';

interface NumberFieldProps {
  name: string;
  // Without one the field is empty.
  value: number | undefined;
  min: number;
  max: number;
  className: string;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  onChange: (value: number) => void;
}

// A limit at each key press would turn the 1 of 13 into 10, so it waits until the field is left. A click on a button to save leaves it too.
const NumberField: React.FC<NumberFieldProps> = React.memo(({ name, value, min, max, className, isDisabled = false, isReadOnly = false, onChange }) => {
  const [typedText, setTypedText] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTypedText(e.target.value);
  };

  const handleBlur = () => {
    setTypedText(null);
    if (!typedText) return;
    const newValue = Math.max(min, Math.min(max, Math.trunc(Number(typedText))));
    if (newValue !== value) onChange(newValue);
  };

  return (
    <input
      name={name}
      type="number"
      className={className}
      // React compares a number by its value and would leave 012 as it is.
      value={typedText ?? String(value ?? '')}
      min={min}
      max={max}
      disabled={isDisabled}
      readOnly={isReadOnly}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
});

NumberField.displayName = 'NumberField';

export default NumberField;
