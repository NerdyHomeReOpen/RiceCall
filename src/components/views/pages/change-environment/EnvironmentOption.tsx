import React from 'react';
import { useTranslation } from 'react-i18next';

interface EnvironmentOptionProps {
  option: { translationKey: string; value: 'prod' | 'dev' };
  onEnvironmentSelect: (value: 'prod' | 'dev') => void;
}

const EnvironmentOption: React.FC<EnvironmentOptionProps> = React.memo(({ option, onEnvironmentSelect }) => {
  const { t } = useTranslation();

  const handleClick = () => {
    onEnvironmentSelect(option.value);
  };

  return (
    <button
      key={option.value}
      className="w-[200px] h-[42px] mt-[10px] text-text-inverse cursor-pointer bg-button-auth rounded-[4px] hover:bg-button-auth-hover active:bg-button-auth disabled:cursor-not-allowed disabled:bg-button-auth disabled:opacity-60"
      onClick={handleClick}
    >
      {t(option.translationKey)}
    </button>
  );
});

EnvironmentOption.displayName = 'EnvironmentOption';

export default EnvironmentOption;
