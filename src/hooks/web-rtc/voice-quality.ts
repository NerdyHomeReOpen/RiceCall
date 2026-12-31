export type VoiceQuality = {
  protocol: string;
  // Of the packets since the last reading.
  lossRate: number;
  jitterMs: number;
  totals: { lost: number; received: number };
};

type Report = Record<string, unknown> & { type: string; id: string };

const sumOf = (reports: Report[], key: string): number => reports.reduce((sum, report) => sum + (Number(report[key]) || 0), 0);

// What the statistics of a transport say about the voice on it. Without the addresses, which must not get into the log.
export function readVoiceQuality(stats: Iterable<Report>, direction: 'send' | 'recv', previous: VoiceQuality | null): VoiceQuality | null {
  const reports = [...stats];
  const ofType = (type: string) => reports.filter((report) => report.type === type);
  const voices = ofType(direction === 'recv' ? 'inbound-rtp' : 'remote-inbound-rtp');
  if (!voices.length) return null;
  const pairs = ofType('candidate-pair');

  // The pair of a connection that breaks no longer counts as one that works.
  const selectedId = ofType('transport')[0]?.selectedCandidatePairId;

  const pair = pairs.find((report) => report.id === selectedId) ?? pairs.find((report) => report.state === 'succeeded' && report.nominated);
  const candidate = ofType('local-candidate').find((report) => report.id === pair?.localCandidateId);
  const lost = sumOf(voices, 'packetsLost');

  // Of what was sent, Main Service only tells what is missing.
  const received = direction === 'recv' ? sumOf(voices, 'packetsReceived') : Math.max(0, sumOf(ofType('outbound-rtp'), 'packetsSent') - lost);

  // The numbers start again with every new voice.
  const last = previous?.totals;

  const isContinued = !!last && lost >= last.lost && received >= last.received;
  const newlyLost = isContinued ? lost - last.lost : 0;
  const newlyReceived = isContinued ? received - last.received : 0;
  const total = newlyLost + newlyReceived;

  return {
    protocol: String(candidate?.protocol ?? previous?.protocol ?? 'unknown'),
    lossRate: total ? newlyLost / total : 0,
    jitterMs: Math.round(Math.max(...voices.map((report) => Number(report.jitter) || 0)) * 1000),
    totals: { lost, received },
  };
}

export function describeVoiceQuality({ protocol, lossRate, jitterMs }: VoiceQuality): string {
  return `${protocol}, ${(lossRate * 100).toFixed(1)}% lost, jitter ${jitterMs}ms`;
}
