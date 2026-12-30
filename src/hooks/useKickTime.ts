import { useState } from 'react';

import { KICK_TIME_UNITS } from '@/constants';

type KickTimeUnit = keyof typeof KICK_TIME_UNITS;

export type UseKickTimeResult = {
  time: number;
  unit: KickTimeUnit;
  timeOptions: number[];
  changeTime: (time: number) => void;
  changeUnit: (unit: string) => void;
  getBlockedUntil: () => number;
};

export const useKickTime = (): UseKickTimeResult => {
  const [time, setTime] = useState<number>(1);
  const [unit, setUnit] = useState<KickTimeUnit>('hours');

  const changeUnit = (newUnit: string) => {
    if (!(newUnit in KICK_TIME_UNITS)) return;
    setUnit(newUnit as KickTimeUnit);

    // The list shows its first number when it does not have the chosen one.
    if (time > KICK_TIME_UNITS[newUnit as KickTimeUnit].maxTime) setTime(1);
  };

  return {
    time,
    unit,
    timeOptions: Array.from({ length: KICK_TIME_UNITS[unit].maxTime }, (_, index) => index + 1),
    changeTime: setTime,
    changeUnit,
    getBlockedUntil: () => Date.now() + time * KICK_TIME_UNITS[unit].durationMs,
  };
};
