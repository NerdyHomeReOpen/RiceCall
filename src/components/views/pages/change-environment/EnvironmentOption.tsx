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
    <button className="auth-button" onClick={handleClick}>
      {t(option.translationKey)}
    </button>
  );
});

EnvironmentOption.displayName = 'EnvironmentOption';

export default EnvironmentOption;
