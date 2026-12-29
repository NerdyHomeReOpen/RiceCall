import React from 'react';

interface RegisterFieldProps {
  ref?: React.Ref<HTMLInputElement>;
  name: string;
  type?: 'text' | 'password' | 'email';
  label: string;
  value: string;
  placeholder: string;
  hint: string;
  error: string;
  isValid: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
}

const RegisterField: React.FC<RegisterFieldProps> = React.memo(({ ref, name, type = 'text', label, value, placeholder, hint, error, isValid, onChange, onBlur }) => (
  <div>
    <div className="flex items-center h-[30px]">
      <div className="w-[200px] pr-[4px] text-[13px] text-text-color-secondary text-right whitespace-nowrap">{`${label}：`}</div>
      <input
        ref={ref}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        className="field w-[230px] h-[30px] px-[4px] text-[13px] text-text-auth placeholder:text-text-auth-hint"
        aria-invalid={!!error}
      />
      {isValid && <div className="w-[14px] h-[14px] ml-[5px] bg-[url('/status_right.png')]" />}
    </div>
    <div className={`max-w-[400px] py-[3px] ml-[202px] text-[12px] leading-[14px] ${error ? 'text-text-field-error' : 'text-text-auth-hint'}`}>{error || hint}</div>
  </div>
));

RegisterField.displayName = 'RegisterField';

export default RegisterField;
