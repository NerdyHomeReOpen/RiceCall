import os from 'os';

const CHECK_INTERVAL_MS = 1_000;

// An adapter gives itself these before the network can be used. They lead no further than the next router.
const LOCAL_ADDRESS_REGEX = /^(?:fe80:|169\.254\.)/i;

export type AddressWatch = {
  start: () => void;
  stop: () => void;
};

function readAddresses(): Set<string> {
  const entries = Object.values(os.networkInterfaces()).flatMap((addresses) => addresses ?? []);
  return new Set(entries.filter(({ address, internal }) => !internal && !LOCAL_ADDRESS_REGEX.test(address)).map(({ address }) => address));
}

// With an adapter that is always there, such as one of a virtual machine, the system does not say that the network is back. A new address of the computer says it as well.
// tryNow gives false when it is too early for another attempt. The address still counts as new then, so the next look tries again.
export function createAddressWatch(tryNow: () => boolean): AddressWatch {
  let known = new Set<string>();
  let timer: NodeJS.Timeout | null = null;

  const look = () => {
    const addresses = readAddresses();
    const hasNew = [...addresses].some((address) => !known.has(address));
    if (!hasNew || tryNow()) known = addresses;
  };

  return {
    start: () => {
      if (timer) return;
      known = readAddresses();
      timer = setInterval(look, CHECK_INTERVAL_MS);
    },
    stop: () => {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
