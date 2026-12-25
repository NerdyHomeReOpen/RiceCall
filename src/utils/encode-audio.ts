type StereoBuffer = { left: Float32Array; right: Float32Array };

export function encodeAudio(buffers: StereoBuffer[], sampleRate: number): ArrayBuffer {
  const left = buffers.flatMap((b) => Array.from(b.left));
  const right = buffers.flatMap((b) => Array.from(b.right));
  const length = left.length + right.length;
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * 2, true);
  let offset = 44;

  for (let i = 0; i < left.length; i++) {
    const leftSample = Math.max(-1, Math.min(1, left[i]));
    const rightSample = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, leftSample * 0x7fff, true);
    view.setInt16(offset + 2, rightSample * 0x7fff, true);
    offset += 4;
  }

  return buffer;
}
