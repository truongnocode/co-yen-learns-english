import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startRecording, stopRecording } from './recorder';

const stop = vi.fn();
/** A browser that records only the given types, as Safari and Chrome do. */
const browserWith = (...types: string[]) => {
  class Recorder {
    static isTypeSupported = (type: string) => types.includes(type);
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    mimeType: string;
    constructor(public stream: MediaStream, options?: { mimeType?: string }) {
      if (options?.mimeType && !types.includes(options.mimeType)) throw new DOMException('mimeType is not supported', 'NotSupportedError');
      this.mimeType = options?.mimeType ?? types[0] ?? '';
    }
    start() { if (!types.length) throw new DOMException('cannot record', 'NotSupportedError'); }
    stop() { this.ondataavailable?.({ data: new Blob(['voice']) }); this.onstop?.(); }
  }
  vi.stubGlobal('MediaRecorder', Recorder);
};
beforeEach(() => vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) } }));
afterEach(() => { vi.unstubAllGlobals(); stop.mockClear(); });

it.each([
  ['Chrome', ['audio/webm;codecs=opus'], 'audio/webm'],
  ['Safari before 18.4', ['audio/mp4'], 'audio/mp4'],
  ['a browser with another format', ['audio/ogg'], 'audio/ogg'],
])('records in %s and turns the microphone off afterwards', async (_name, types, expected) => {
  browserWith(...types);
  await startRecording();
  const voice = await stopRecording();
  expect(voice.type).toBe(expected);
  expect(voice.size).toBeGreaterThan(0);
  expect(stop).toHaveBeenCalledTimes(1);
});

it('does not leave the microphone on when recording cannot start', async () => {
  browserWith();
  await expect(startRecording()).rejects.toThrow('cannot record');
  expect(stop).toHaveBeenCalledTimes(1);
});
