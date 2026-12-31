import React from 'react';
import { useTranslation } from 'react-i18next';

interface DeviceSelectProps {
  name: string;
  defaultLabel: string;
  deviceLabel: string;
  devices: MediaDeviceInfo[];
  value: string;
  onChange: (deviceId: string) => void;
}

const DeviceSelect: React.FC<DeviceSelectProps> = React.memo(({ name, defaultLabel, deviceLabel, devices, value, onChange }) => {
  const { t } = useTranslation();

  // Without an option of its own the saved device would look like the default one, which could then not be chosen.
  const isGone = value !== '' && !devices.some((device) => device.deviceId === value);

  return (
    <div className="select-box w-[280px] min-w-0 mb-px ml-[5px]">
      <select name={name} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">
          {defaultLabel} ({devices[0]?.label || t('unknown-device')})
        </option>
        {isGone && <option value={value}>{t('unknown-device')}</option>}
        {devices.map((device, index) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label || `${deviceLabel} ${index + 1}`}
          </option>
        ))}
      </select>
    </div>
  );
});

DeviceSelect.displayName = 'DeviceSelect';

export default DeviceSelect;
