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
      className="w-[200px] h-[42px] mt-[10px] text-white cursor-pointer bg-[#1680ce] rounded-[4px] hover:bg-[#419ddd] active:bg-[#1680ce] disabled:cursor-not-allowed disabled:bg-[#1680ce] disabled:opacity-60"
      onClick={handleClick}
    >
      {t(option.translationKey)}
    </button>
  );
});

EnvironmentOption.displayName = 'EnvironmentOption';

export default EnvironmentOption;
