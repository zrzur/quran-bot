// One station per server: stays in a voice channel and recites surah after surah (or plays a
// live radio), reconnecting by itself when the voice connection or the audio drops.
import {
  AudioSource, LocalAudioTrack, Room, RoomEvent, TrackPublishOptions, TrackSource,
} from "@livekit/rtc-node";
import { CHANNELS, SAMPLE_RATE, playUrl } from "./player.js";
import { hasSurah, knownReciter, radio, reciterFor, surahUrl } from "./reciters.js";

const sleep = (ms, signal) => new Promise((resolve) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
});

export const DEFAULT_STATE = {
  channelId: null, enabled: true, surah: 1, position: 0, reciter: "alafasy", volume: 80, loop: true, radio: null,
};

/** Clean a saved or given state */
export function normalizeState(s) {
  const out = { ...DEFAULT_STATE, ...s };
  out.surah = Math.min(114, Math.max(1, Math.trunc(Number(out.surah)) || 1));
  out.position = Math.max(0, Number(out.position) || 0);
  out.volume = Math.min(100, Math.max(0, Math.trunc(Number(out.volume)) || 0));
  if (!knownReciter(out.reciter)) out.reciter = DEFAULT_STATE.reciter;
  out.enabled = !!out.enabled;
  out.loop = out.loop !== false;
  if (out.radio && !radio(out.radio)) out.radio = null;
  return out;
}

export class Station {
  /**
   * @param voice   the SDK's client.voice (gives LiveKit tickets)
   * @param save    (state) => void, called on every change
   */
  constructor({ serverId, state, voice, save, ffmpeg, log = console }) {
    this.serverId = serverId;
    this.voice = voice;
    this.saveState = save;
    this.ffmpeg = ffmpeg;
    this.log = {
      info: (m) => log.info(`[${serverId}] ${m}`),
      warn: (m) => log.warn(`[${serverId}] ${m}`),
      error: (m) => log.error(`[${serverId}] ${m}`),
    };
    this.state = normalizeState(state);
    this.room = null;
    this.source = null;
    this.playCtl = null; // aborts what plays now
    this.wake = null; // wakes the loop while it is stopped
    this.listeners = new Set();
    this.saveTimer = null;
    this.closing = false;
    this.running = null;
    this.since = null; // when what plays now began
    this.live = null; // { url, key }: a live broadcast for a while (the Friday prayer), not saved
  }

  /**
   * Play a live broadcast instead of the recitation for a while, or stop it (null).
   * The surah and its position stay saved: the recitation goes on where it stopped.
   */
  setLive(live) {
    if ((this.live?.url ?? null) === (live?.url ?? null)) return;
    this.live = live;
    this.log.info(live ? `live broadcast ${live.key} starts` : "live broadcast ends, back to the recitation");
    this.#changed(false);
    this.playCtl?.abort();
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
      try { fn(this); } catch (error) { this.log.error(error?.stack ?? error); }
    }
    if (save) this.#save();
  }

  #save(now = false) {
    clearTimeout(this.saveTimer);
    const write = () => {
      try { this.saveState({ ...this.state }); } catch (error) { this.log.warn(`could not save: ${error.message}`); }
    };
    if (now) return write();
    this.saveTimer = setTimeout(write, 2000);
  }

  // ---- controls ---------------------------------------------------------------

  /** Start (and if `channelId` is given, move to that channel) */
  async start(channelId) {
    if (channelId && channelId !== this.state.channelId) {
      this.state.channelId = channelId;
      this.playCtl?.abort();
      await this.#disconnect();
    }
    this.state.enabled = true;
    this.#changed();
    this.wake?.();
    if (!this.running) this.running = this.run();
  }

  async stop() {
    this.state.enabled = false;
    this.since = null;
    this.#changed();
    this.playCtl?.abort();
    await this.#disconnect();
  }

  playSurah(n) {
    this.state.radio = null;
    this.state.surah = n;
    this.state.position = 0;
    this.#changed();
    this.playCtl?.abort();
  }

  next() {
    this.playSurah(this.state.surah >= 114 ? 1 : this.state.surah + 1);
  }

  previous() {
    this.playSurah(this.state.surah <= 1 ? 114 : this.state.surah - 1);
  }

  setReciter(id) {
    this.state.radio = null;
    this.state.reciter = id;
    this.state.position = 0;
    this.#changed();
    this.playCtl?.abort();
  }

  setRadio(id) {
    this.state.radio = id;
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
    const ticket = await this.voice.join(this.state.channelId);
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
    this.log.info(`joined voice channel ${this.state.channelId} on node ${ticket.node}`);
  }

  async #disconnect() {
    const room = this.room;
    this.room = null;
    this.source = null;
    if (room) {
      try { await room.disconnect(); } catch (error) { this.log.warn(`disconnect: ${error.message}`); }
    }
  }

  #advance() {
    this.state.surah = this.state.surah >= 114 ? 1 : this.state.surah + 1;
    this.state.position = 0;
    this.#save();
  }

  // ---- the loop -------------------------------------------------------------------

  /** Runs until close(): connects, plays, advances, retries */
  async run() {
    let connectDelay = 2000;
    let failures = 0;
    while (!this.closing) {
      if (!this.state.enabled || !this.state.channelId) {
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

      // A live broadcast for a while (the Friday prayer from Makkah)
      if (this.live) {
        const live = this.live;
        this.since = Date.now();
        this.#changed(false);
        this.playCtl = new AbortController();
        const result = await playUrl({
          url: live.url, source: this.source, ffmpeg: this.ffmpeg, signal: this.playCtl.signal,
          getVolume: () => this.state.volume,
        });
        this.playCtl = null;
        if (result.aborted) continue;
        if (!result.ok) this.log.error(`live: ${result.error}`);
        await sleep(3000);
        continue;
      }

      // Live radio: play the stream; when it ends, start it again
      if (this.state.radio) {
        const station = radio(this.state.radio);
        if (!station) {
          this.state.radio = null;
          continue;
        }
        this.since = Date.now();
        this.#changed(false);
        this.log.info(`playing radio ${station.latin}`);
        this.playCtl = new AbortController();
        const result = await playUrl({
          url: station.url, source: this.source, ffmpeg: this.ffmpeg, signal: this.playCtl.signal,
          getVolume: () => this.state.volume,
        });
        this.playCtl = null;
        if (result.aborted) continue;
        if (!result.ok) this.log.error(`radio: ${result.error}`);
        await sleep(3000);
        continue;
      }

      const reciter = this.currentReciter;
      if (!hasSurah(reciter, this.state.surah)) {
        // this recording lacks the surah: go on with the next one
        this.#advance();
        continue;
      }
      const { surah, position } = this.state;
      this.since = Date.now() - position * 1000; // when this surah began, for the panel
      this.#changed(false); // shows the surah now playing
      this.log.info(`playing surah ${surah} (${reciter})${position ? ` from ${Math.floor(position)}s` : ""}`);

      this.playCtl = new AbortController();
      const result = await playUrl({
        url: surahUrl(reciter, surah),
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
        this.#advance();
        continue;
      }

      failures++;
      this.log.error(`playback failed (${failures}): ${result.error}`);
      if (failures >= 5) {
        // A missing or broken file must not stop the station: go on with the next surah.
        this.log.error(`skipping surah ${this.state.surah} after ${failures} failures`);
        failures = 0;
        this.#advance();
      }
      await sleep(Math.min(2000 * 2 ** failures, 60000));
    }
  }

  async close() {
    this.closing = true;
    this.playCtl?.abort();
    this.wake?.();
    this.#save(true);
    await this.#disconnect();
  }
}
