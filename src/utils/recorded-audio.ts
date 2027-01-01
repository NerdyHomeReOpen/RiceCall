const HEADER_SIZE = 44;
const CHANNEL_COUNT = 2;
const BYTES_PER_SAMPLE = 2;
const MAX_SAMPLE = 0x7fff;
const toSample = (value: number) => Math.max(-1, Math.min(1, value)) * MAX_SAMPLE;

// A recording as the 16-bit samples of a WAV file, left and right in turn. The browser gives pieces of a few milliseconds; they are gathered in
// blocks of a second, because an array for each of them needs more memory than the sound in it.
export class RecordedAudio {
  private readonly sampleRate: number;
  private readonly blocks: Int16Array[] = [];
  private freeInLastBlock = 0;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
  }

  add(left: Float32Array, right: Float32Array): void {
    for (let i = 0; i < left.length; i++) {
      if (!this.freeInLastBlock) {
        this.freeInLastBlock = this.sampleRate * CHANNEL_COUNT;
        this.blocks.push(new Int16Array(this.freeInLastBlock));
      }

      const block = this.blocks[this.blocks.length - 1];
      const position = block.length - this.freeInLastBlock;
      block[position] = toSample(left[i]);
      block[position + 1] = toSample(right[i]);
      this.freeInLastBlock -= CHANNEL_COUNT;
    }
  }

  toWav(): ArrayBuffer {
    const sampleCount = this.blocks.length * this.sampleRate * CHANNEL_COUNT - this.freeInLastBlock;
    const dataSize = sampleCount * BYTES_PER_SAMPLE;
    const wav = new ArrayBuffer(HEADER_SIZE + dataSize);
    const view = new DataView(wav);

    const writeString = (offset: number, text: string) => {
      for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    };

    writeString(0, 'RIFF');
    view.setUint32(4, HEADER_SIZE - 8 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, CHANNEL_COUNT, true);
    view.setUint32(24, this.sampleRate, true);
    view.setUint32(28, this.sampleRate * CHANNEL_COUNT * BYTES_PER_SAMPLE, true);
    view.setUint16(32, CHANNEL_COUNT * BYTES_PER_SAMPLE, true);
    view.setUint16(34, BYTES_PER_SAMPLE * 8, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);
    const samples = new Int16Array(wav, HEADER_SIZE);
    let offset = 0;

    for (const block of this.blocks) {
      const used = block.subarray(0, Math.min(block.length, sampleCount - offset));
      samples.set(used, offset);
      offset += used.length;
    }

    return wav;
  }
}
