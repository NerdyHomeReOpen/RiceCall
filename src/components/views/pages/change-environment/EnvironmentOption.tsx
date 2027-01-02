import React from 'react';
import { useTranslation } from 'react-i18next';

import type { ENVIRONMENT_OPTIONS } from '@/constants';

interface EnvironmentOptionProps {
  option: (typeof ENVIRONMENT_OPTIONS)[number];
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
