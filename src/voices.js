// More than one voice (Maher, 2026-12-13): two people listen in one room and a third wants the
// Quran in another. The main bot is the only one people talk to: commands, panels, posts. Helper
// bots ("Quran 2", "Quran 3", …, tokens in QURAN_HELPER_TOKENS) are only voices: the main bot
// sends a free one to a Quran room when someone comes in, and frees it when the room is empty.
//
// Per server (store key "rooms"): { [voice channel id]: { mode: "always" | "ondemand", lang } }.
//   always    a helper recites there around the clock (another language's 24-hour room)
//   ondemand  a helper comes when a person joins and leaves a minute after the last one goes
// Each room keeps its own surah, reciter and place (store key `voice@<channel id>`).
import { Station } from "./station.js";

/** How long an on-demand room stays served after its last listener left */
export const EMPTY_GRACE = 60_000;

const P_VIEW = 1048576;
const P_CONNECT = 1073741824;
const P_SPEAK = 2147483648;

export class Voices {
  /**
   * @param helpers  [{ id, name, voice }]: logged-in helper bots (voice: their client.voice)
   * @param voiceStates  () => Map<channelId, Map<userId, state>>: who is in which room now
   * @param mainId   () => the main bot's user id
   */
  constructor({ client, store, helpers = [], voiceStates, mainId, ffmpeg, log = console, onChange = () => {}, appUrl = "", now = () => Date.now(), makeStation = null }) {
    Object.assign(this, { client, store, helpers, voiceStates, mainId, ffmpeg, log, onChange, appUrl, now });
    this.makeStation = makeStation ?? ((o) => new Station(o));
    this.stations = new Map(); // channel id → { station, helper, server }
    this.members = new Map(); // `${server}:${helper id}` → true | false (is the helper in that server)
    this.emptySince = new Map(); // channel id → when its last listener left
    this.busy = new Map(); // server → promise of the balance running now
  }

  get count() {
    return this.helpers.length;
  }

  /** Our own bots: they are not listeners */
  #ours(userId) {
    return userId === this.mainId?.() || this.helpers.some((h) => h.id === userId);
  }

  /** People (not our bots) in a voice room now */
  listeners(channelId) {
    const inRoom = this.voiceStates?.()?.get(channelId);
    if (!inRoom) return 0;
    return [...inRoom.keys()].filter((id) => !this.#ours(id)).length;
  }

  rooms(server) {
    return this.store.get(server, "rooms", {}) ?? {};
  }

  setRoom(server, channelId, mode, lang = null) {
    const rooms = this.rooms(server);
    if (mode) rooms[channelId] = { mode, lang: lang ?? rooms[channelId]?.lang ?? null };
    else delete rooms[channelId];
    this.store.set(server, "rooms", rooms);
  }

  /** The station of a helper room, if a helper is there now */
  stationIn(channelId) {
    return this.stations.get(channelId)?.station ?? null;
  }

  /** The room of a language around the clock, and its station if served */
  roomOf(server, lang) {
    const found = Object.entries(this.rooms(server)).find(([, r]) => r.mode === "always" && r.lang === lang);
    return found ? { channelId: found[0], station: this.stationIn(found[0]) } : null;
  }

  /** Is this helper a member of the server? (asked once, then remembered for a while) */
  async #isMember(server, helper) {
    const key = `${server}:${helper.id}`;
    if (this.members.has(key)) return this.members.get(key);
    let yes = false;
    try {
      await this.client.members.fetch(server, helper.id);
      yes = true;
    } catch {
      yes = false;
    }
    this.members.set(key, yes);
    setTimeout(() => this.members.delete(key), yes ? 3_600_000 : 120_000).unref?.();
    return yes;
  }

  /** Forget what we know of a server's members (a bot joined or left) */
  forget(server) {
    for (const key of this.members.keys()) if (key.startsWith(`${server}:`)) this.members.delete(key);
  }

  /** A helper in this server that is in no room of it yet */
  async #free(server) {
    const taken = new Set([...this.stations.values()].filter((s) => s.server === server).map((s) => s.helper.id));
    for (const helper of this.helpers) {
      if (taken.has(helper.id)) continue;
      if (await this.#isMember(server, helper)) return helper;
    }
    return null;
  }

  /** Helpers not yet in a server, with the link that adds them */
  async missing(server) {
    const out = [];
    for (const h of this.helpers) {
      if (!(await this.#isMember(server, h))) out.push({ name: h.name, url: `${this.appUrl}/bot/${h.id}` });
    }
    return out;
  }

  async #serve(server, channelId, helper) {
    // the helper may see, join and speak in this room
    try {
      await this.client.channels.setMemberPermissions(channelId, helper.id, P_VIEW + P_CONNECT + P_SPEAK);
    } catch (error) {
      this.log.warn?.(`[${server}] ${helper.name}: rights in ${channelId}: ${error.message}`);
    }
    const station = this.makeStation({
      serverId: server,
      state: { ...this.store.get(server, `voice@${channelId}`, {}), channelId, enabled: true },
      voice: helper.voice,
      save: (state) => this.store.set(server, `voice@${channelId}`, state),
      ffmpeg: this.ffmpeg,
      log: this.log,
    });
    station.onChange?.(() => this.onChange(server, channelId));
    this.stations.set(channelId, { station, helper, server });
    this.log.info?.(`[${server}] ${helper.name} goes to ${channelId}`);
    await station.start(channelId);
    this.onChange(server, channelId);
  }

  async #release(channelId) {
    const s = this.stations.get(channelId);
    if (!s) return;
    this.stations.delete(channelId);
    this.emptySince.delete(channelId);
    this.log.info?.(`[${s.server}] ${s.helper.name} leaves ${channelId}`);
    await s.station.close().catch(() => {});
    this.onChange(s.server, channelId);
  }

  /** Send helpers where they are wanted and free the ones that are not (one run per server) */
  balance(server) {
    const previous = this.busy.get(server) ?? Promise.resolve();
    const run = previous.then(() => this.#balance(server)).catch((error) => this.log.warn?.(`[${server}] voices: ${error.message}`));
    this.busy.set(server, run);
    return run;
  }

  async #balance(server) {
    const rooms = this.rooms(server);
    const now = this.now();
    // free what is no longer wanted
    for (const [channelId, s] of [...this.stations]) {
      if (s.server !== server) continue;
      const room = rooms[channelId];
      if (!room) {
        await this.#release(channelId);
        continue;
      }
      if (room.mode !== "ondemand") continue;
      if (this.listeners(channelId) > 0) {
        this.emptySince.delete(channelId);
      } else {
        if (!this.emptySince.has(channelId)) this.emptySince.set(channelId, now);
        if (now - this.emptySince.get(channelId) >= EMPTY_GRACE) await this.#release(channelId);
      }
    }
    if (!this.helpers.length) return;
    // around-the-clock rooms first, then rooms where someone listens
    const wanted = Object.entries(rooms)
      .filter(([id, r]) => !this.stations.has(id) && (r.mode === "always" || this.listeners(id) > 0))
      .sort(([, a], [, b]) => (a.mode === "always" ? 0 : 1) - (b.mode === "always" ? 0 : 1));
    for (const [channelId] of wanted) {
      const helper = await this.#free(server);
      if (!helper) break;
      await this.#serve(server, channelId, helper);
    }
  }

  /** Every server with Quran rooms */
  balanceAll() {
    return Promise.all(this.store.all("rooms").map(({ server }) => this.balance(server)));
  }

  /** Someone came into or left a voice room */
  onVoice(server, channelIds) {
    const rooms = this.rooms(server);
    if (channelIds.some((id) => id && (rooms[id] || this.stations.has(id)))) void this.balance(server);
  }

  async close() {
    await Promise.all([...this.stations.values()].map((s) => s.station.close().catch(() => {})));
  }
}

/** Log the helper bots in (QURAN_HELPER_TOKENS, comma-separated) */
export async function loginHelpers({ tokens, Client, apiUrl, wsUrl, log = console, status = null }) {
  const helpers = [];
  for (const [k, token] of tokens.entries()) {
    try {
      const c = new Client({ token, apiUrl, wsUrl, onError: (error) => log.error?.(`helper ${k + 2}: ${error?.message ?? error}`) });
      c.on?.("error", (error) => log.warn?.(`helper ${k + 2} gateway: ${error?.message ?? error}`));
      await c.login();
      const id = c.user?._id ?? c.user?.id;
      const name = c.user?.username ?? c.user?.name ?? `Quran ${k + 2}`;
      if (status) await c.setStatus(status).catch(() => {});
      helpers.push({ id, name, voice: c.voice, client: c });
      log.info?.(`helper signed in as ${name}`);
    } catch (error) {
      log.error?.(`helper ${k + 2} could not sign in: ${error.message}`);
    }
  }
  return helpers;
}
