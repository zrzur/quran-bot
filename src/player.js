// Decodes one MP3 with FFmpeg and feeds it, 10 ms at a time, into a LiveKit AudioSource.
import { spawn } from "node:child_process";
import { AudioFrame } from "@livekit/rtc-node";

export const SAMPLE_RATE = 48000;
export const CHANNELS = 1;
const FRAME_SAMPLES = SAMPLE_RATE / 100; // 10 ms
const FRAME_BYTES = FRAME_SAMPLES * 2 * CHANNELS; // 16-bit PCM

/** Scale 16-bit samples in place; volume 0–100 (%), clipped to the 16-bit range */
export function applyVolume(samples, volume) {
  if (volume === 100) return samples;
  const gain = Math.max(0, volume) / 100;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.round(samples[i] * gain);
    samples[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : v;
  }
  return samples;
}

/**
 * Play `url` into `source`, starting `offsetSec` seconds in.
 * Resolves with { ok: true } at the end of the file, { ok: false, error } when FFmpeg
 * failed, or { ok: false, aborted: true } after `signal` aborted.
 * `onProgress(seconds)` is called about once a second with the position.
 * `getVolume()` is read for every frame, so a volume change is heard at once.
 */
export async function playUrl({ url, source, offsetSec = 0, getVolume, onProgress, signal, ffmpeg = "ffmpeg" }) {
  const args = [
    "-hide_banner", "-loglevel", "error", "-nostdin",
    "-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_on_network_error", "1",
    "-reconnect_delay_max", "15", "-rw_timeout", "30000000",
    ...(offsetSec > 0 ? ["-ss", String(offsetSec)] : []),
    "-i", url,
    "-vn", "-f", "s16le", "-ar", String(SAMPLE_RATE), "-ac", String(CHANNELS), "pipe:1",
  ];
  const proc = spawn(ffmpeg, args, { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  proc.stderr.on("data", (d) => { stderr = (stderr + d).slice(-2000); });
  const exited = new Promise((resolve) => {
    proc.on("close", (code) => resolve(code));
    proc.on("error", (err) => { stderr += String(err); resolve(-1); });
  });
  const onAbort = () => proc.kill("SIGKILL");
  signal?.addEventListener("abort", onAbort, { once: true });

  let pending = Buffer.alloc(0);
  let frames = 0;
  try {
    for await (const chunk of proc.stdout) {
      if (signal?.aborted) break;
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= FRAME_BYTES) {
        if (signal?.aborted) break;
        // Copy into an aligned buffer: Int16Array needs an even byte offset.
        const samples = new Int16Array(FRAME_SAMPLES * CHANNELS);
        Buffer.from(samples.buffer).set(pending.subarray(0, FRAME_BYTES));
        pending = pending.subarray(FRAME_BYTES);
        applyVolume(samples, getVolume());
        await source.captureFrame(new AudioFrame(samples, SAMPLE_RATE, CHANNELS, FRAME_SAMPLES));
        if (++frames % 100 === 0) onProgress?.(offsetSec + frames / 100);
      }
    }
  } catch (error) {
    if (!signal?.aborted) {
      proc.kill("SIGKILL");
      return { ok: false, error: String(error) };
    }
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
  if (signal?.aborted) {
    proc.kill("SIGKILL");
    return { ok: false, aborted: true };
  }
  const code = await exited;
  if (code !== 0) return { ok: false, error: `ffmpeg exited with ${code}: ${stderr.trim()}` };
  // Let what is queued be heard before the next surah starts.
  await source.waitForPlayout?.();
  return { ok: true, seconds: offsetSec + frames / 100 };
}
