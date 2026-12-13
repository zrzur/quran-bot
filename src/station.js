// The station: stays in one voice channel and plays surah after surah,
// reconnecting by itself when the voice connection or the audio source drops.
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import {
  AudioSource, LocalAudioTrack, Room, RoomEvent, TrackPublishOptions, TrackSource,
} from "@livekit/rtc-node";
import { CHANNELS, SAMPLE_RATE, playUrl } from "./player.js";
import { reciterFor, surahUrl, RECITERS } from "./reciters.js";

const sleep = (ms, signal) => new Promise((resolve) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
});

export const DEFAULT_STATE = { enabled: true, surah: 1, position: 0, reciter: "alafasy", volume: 80, loop: true };

export class Station {
  constructor({ voice, channelId, stateFile, ffmpeg, log = console }) {
    this.voice = voice; // the SDK's client.voice (gives LiveKit tickets)
    this.channelId = channelId;
    this.stateFile = stateFile;
    this.ffmpeg = ffmpeg;
    this.log = log;
    this.state = { ...DEFAULT_STATE };
    this.room = null;
    this.source = null;
    this.playCtl = null; // aborts the current surah
    this.wake = null; // wakes the loop while it is stopped
    this.listeners = new Set();
    this.saveTimer = null;
    this.closing = false;
  }

  /** Read the saved state (where it stopped), keeping defaults for anything missing */
  async load(defaults = {}) {
    let saved = {};
    try {
      saved = JSON.parse(await readFile(this.stateFile, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") this.log.warn(`state file unreadable, starting fresh: ${error.message}`);
    }
    const s = { ...DEFAULT_STATE, ...defaults, ...saved };
    s.surah = Math.min(114, Math.max(1, Math.trunc(Number(s.surah)) || 1));
    s.position = Math.max(0, Number(s.position) || 0);
    s.volume = Math.min(100, Math.max(0, Math.trunc(Number(s.volume)) || 0));
    if (s.reciter !== "rotate" && !RECITERS[s.reciter]) s.reciter = DEFAULT_STATE.reciter;
    this.state = s;
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  /** The reciter of the surah now playing */
  get currentReciter() {
    return reciterFor(this.state.reciter, this.state.surah);
  }

  #changed(save = true) {
    for (const fn of this.listeners) {
      try { fn(this.state); } catch (error) { this.log.error(error); }
    }
    if (save) this.#save();
  }

  #save(now = false) {
    clearTimeout(this.saveTimer);
    const write = async () => {
      const tmp = `${this.stateFile}.tmp`;
      try {
        await mkdir(dirname(this.stateFile), { recursive: true });
        await writeFile(tmp, JSON.stringify(this.state, null, 2));
        await rename(tmp, this.stateFile);
      } catch (error) {
        this.log.warn(`could not save state: ${error.message}`);
      }
    };
    if (now) return write();
    this.saveTimer = setTimeout(write, 2000);
  }

  // ---- controls ---------------------------------------------------------------

  start() {
    this.state.enabled = true;
    this.#changed();
    this.wake?.();
  }

  async stop() {
    this.state.enabled = false;
    this.#changed();
    this.playCtl?.abort();
    await this.#disconnect();
  }

  playSurah(n) {
    this.state.surah = n;
    this.state.position = 0;
    this.#changed();
    this.playCtl?.abort();
  }

  next() {
    this.playSurah(this.state.surah >= 114 ? 1 : this.state.surah + 1);
  }

  setReciter(id) {
    this.state.reciter = id;
    this.state.position = 0;
    this.#changed();
    this.playCtl?.abort();
  }

  setVolume(v) {
    this.state.volume = v; // read for every frame: heard at once
    this.#changed();
  }

  setLoop(on) {
    this.state.loop = on;
    this.#changed();
  }

  // ---- voice connection ---------------------------------------------------------

  async #connect() {
    const ticket = await this.voice.join(this.channelId);
    const room = new Room();
    room.on(RoomEvent.Disconnected, (reason) => {
      if (this.room !== room) return;
      this.log.warn(`voice disconnected (${reason ?? "unknown reason"}); will reconnect`);
      this.room = null;
      this.source = null;
      this.playCtl?.abort();
    });
    room.on(RoomEvent.Reconnecting, () => this.log.warn("voice connection unstable, LiveKit is reconnecting"));
    room.on(RoomEvent.Reconnected, () => this.log.info("voice connection back"));
    await room.connect(ticket.url, ticket.token, { autoSubscribe: false, dynacast: false });

    const source = new AudioSource(SAMPLE_RATE, CHANNELS, 1000);
    const track = LocalAudioTrack.createAudioTrack("quran", source);
    const options = new TrackPublishOptions();
    options.source = TrackSource.SOURCE_MICROPHONE;
    await room.localParticipant.publishTrack(track, options);

    this.room = room;
    this.source = source;
    this.log.info(`joined voice channel ${this.channelId} on node ${ticket.node}`);
  }

  async #disconnect() {
    const room = this.room;
    this.room = null;
    this.source = null;
    if (room) {
      try { await room.disconnect(); } catch (error) { this.log.warn(`disconnect: ${error.message}`); }
    }
  }

  // ---- the loop -------------------------------------------------------------------

  /** Runs until close(): connects, plays, advances, retries */
  async run() {
    let connectDelay = 2000;
    let failures = 0;
    while (!this.closing) {
      if (!this.state.enabled) {
        await new Promise((resolve) => { this.wake = resolve; });
        this.wake = null;
        continue;
      }

      if (!this.room) {
        try {
          await this.#connect();
          connectDelay = 2000;
        } catch (error) {
          const message = String(error?.message ?? error);
          const hint = /NOT_ALLOWED/.test(message)
            ? " (the bot may not speak in this channel: check Speak, a server mute, or a stage where it is not a speaker)"
            : "";
          this.log.error(`could not join voice (retry in ${connectDelay / 1000}s): ${message}${hint}`);
          await this.#disconnect();
          await sleep(connectDelay);
          connectDelay = Math.min(connectDelay * 2, 60000);
          continue;
        }
      }

      const { surah, position } = this.state;
      const reciter = this.currentReciter;
      const url = surahUrl(reciter, surah);
      this.#changed(false); // shows the surah now playing
      this.log.info(`playing surah ${surah} (${reciter})${position ? ` from ${Math.floor(position)}s` : ""}`);

      this.playCtl = new AbortController();
      const result = await playUrl({
        url,
        source: this.source,
        offsetSec: position,
        ffmpeg: this.ffmpeg,
        signal: this.playCtl.signal,
        getVolume: () => this.state.volume,
        onProgress: (sec) => {
          this.state.position = sec;
          if (Math.floor(sec) % 15 === 0) this.#save();
        },
      });
      this.playCtl = null;

      if (result.aborted) continue; // skip, new surah or reciter, stop, or a dropped connection
      if (result.ok) {
        failures = 0;
        if (this.state.surah >= 114 && !this.state.loop) {
          this.log.info("finished the whole Quran; around-the-clock is off, stopping");
          this.state.surah = 1;
          this.state.position = 0;
          await this.stop();
          continue;
        }
        this.state.surah = this.state.surah >= 114 ? 1 : this.state.surah + 1;
        this.state.position = 0;
        this.#save();
        continue;
      }

      failures++;
      this.log.error(`playback failed (${failures}): ${result.error}`);
      if (failures >= 5) {
        // A missing or broken file must not stop the station: go on with the next surah.
        this.log.error(`skipping surah ${this.state.surah} after ${failures} failures`);
        failures = 0;
        this.state.surah = this.state.surah >= 114 ? 1 : this.state.surah + 1;
        this.state.position = 0;
        this.#save();
      }
      await sleep(Math.min(2000 * 2 ** failures, 60000));
    }
  }

  async close() {
    this.closing = true;
    this.playCtl?.abort();
    this.wake?.();
    await this.#save(true);
    await this.#disconnect();
  }
}
