// A whole Quran server in one command (Maher, 2026-12-13): the bot is for any server that adds
// it, so /setup server builds, in the server it is run in, everything below, and run again it
// adds only what is missing. (The bot's own server, QURAN_HOME_SERVER, is built the same way at
// each start, with one more room: the daily video's review.)
//
// In more than one language (Maher, 2026-12-13: "English people see everything in English,
// Arabic people in Arabic"): each language has its own rooms and a role. Members choose their
// language in the server's lobby (Zrzur's welcome page asks it when they first open the server,
// and "Your interests" in the server menu any time after), get that language's role and see
// that language's rooms only; every post, panel, video reply and command answer there is in it.
//
// Voice: the main bot recites in the first language's room. With helper bots (src/voices.js)
// each other language's room has a voice around the clock too, and every language gets a
// listening room where a helper comes when someone joins.
import { Permissions } from "@zrzur/sdk/bot";
import { LANGS, t } from "./i18n.js";

const P = Permissions;
const READ = P.ViewChannel + P.ReadMessageHistory;
const WRITE = READ + P.SendMessage + P.SendEmbeds + P.UploadFiles + P.React;
const LISTEN = P.ViewChannel + P.Connect;

/** Each language's own rooms, named in that language */
export const LANG_LAYOUT = [
  {
    category: "homeCatQuran",
    channels: [
      { key: "welcome", name: "homeWelcomeRoom", readOnly: true },
      { key: "videos", name: "homeVideosRoom", readOnly: true },
      { key: "ayat", name: "homeAyatRoom", readOnly: true },
      { key: "azkar", name: "homeAzkarRoom", readOnly: true },
      { key: "duas", name: "homeDuasRoom", readOnly: true },
      { key: "prayer", name: "homePrayerRoom", readOnly: true },
    ],
  },
  {
    category: "homeCatShare",
    channels: [
      { key: "inbox", name: "homeInboxRoom", topic: "homeInboxTopic" },
      { key: "gallery", name: "homeGalleryRoom", readOnly: true },
      { key: "chat", name: "homeChatRoom" },
      { key: "quiz", name: "homeQuizRoom" },
    ],
  },
  {
    category: "homeCatRecite",
    channels: [
      { key: "panel", name: "homePanelRoom", readOnly: true },
      { key: "voice", name: "homeVoiceRoom", type: "Voice" },
      { key: "listen", name: "homeListenRoom", type: "Voice", helpers: true },
    ],
  },
];

/** The reviewers' rooms, in the server's first language */
const STAFF = [
  { key: "dailyReview", name: "homeDailyReviewRoom", ownerOnly: true },
  // the owner drops clips here; each comes back as a Quran video in the review room above
  { key: "studio", name: "homeStudioRoom", ownerOnly: true },
  { key: "subReview", name: "homeSubReviewRoom" },
];

/** Every room of a one-language server (with helper bots) */
export const LAYOUT = [...LANG_LAYOUT, { category: "homeCatStaff", channels: STAFF }];

/** The lobby question's id: one per server */
export const LANGUAGE_QUESTION = "language";

/**
 * Build what is missing in a server and switch its features on.
 * @param langs    the languages, the first one the server's own; one language: no language roles
 * @param voices   the helper bots' pool (src/voices.js), or null
 * @returns the home setting: { shared, langs: {lang: {key: id}}, role, langRoles, channels, missing }
 */
export async function buildHome({
  client, store, server, me, panels, stationFor, voices = null, log = console,
  lang: asked = null, langs: askedLangs = null, city = "Makkah", country = "Saudi Arabia", owner = false,
}) {
  const first = store.get(server, "lang", null) ?? asked ?? askedLangs?.[0] ?? "ar";
  const langs = [...new Set([first, ...(askedLangs ?? []).filter((l) => LANGS.includes(l))])];
  const multi = langs.length > 1;
  const helpers = voices?.count ?? 0;
  if (!store.get(server, "lang", null)) store.set(server, "lang", first);
  const home = upgrade(store.get(server, "home", null), first);
  const info = await client.servers.fetch(server);
  const exists = new Set(info.channels ?? []);
  const roles = info.roles ?? {};
  const roleNamed = (name) => Object.entries(roles).find(([, r]) => r?.name === name)?.[0] ?? null;
  const step = async (what, fn) => {
    try {
      return await fn();
    } catch (error) {
      log.warn?.(`[${server}] home: ${what}: ${error.message}`);
      return null;
    }
  };
  const ensureRole = async (current, name, colour) => {
    if (current && roles[current]) return current;
    const found = roleNamed(name);
    if (found) return found;
    const made = await step(`role ${name}`, () => client.roles.create(server, name));
    if (made && colour) await step(`role colour ${name}`, () => client.roles.edit(server, made.id, { colour }));
    return made?.id ?? null;
  };

  // roles: the reviewers, and one per language when there are several
  home.role = await ensureRole(home.role, t("homeReviewerRole", first), "#C9A961");
  if (multi) {
    for (const l of langs) home.langRoles[l] = await ensureRole(home.langRoles[l], t("langName", l), null);
  }

  let made = 0;
  const make = async (room, category, name, place) => {
    const id = place[room.key];
    if (id && exists.has(id)) return id;
    const ch = await step(`room ${room.key}`, () => client.channels.create(server, {
      name, type: room.type ?? "Text", category: category ?? undefined,
      ...(room.topic ? { description: t(room.topic, room.lang ?? first) } : {}),
    }));
    if (!ch) return null;
    const newId = ch._id ?? ch.id;
    place[room.key] = newId;
    exists.add(newId);
    made += 1;
    // the bot may always write, post files and speak in its rooms
    await step(`rights ${room.key}`, () => client.channels.setMemberPermissions(newId, me, WRITE + (room.type === "Voice" ? P.Connect + P.Speak : 0)));
    return newId;
  };
  /** Who may see and write: everyone, or (several languages) that language's members only */
  const lock = async (id, room, langRole) => {
    if (!id) return;
    const voice = room.type === "Voice";
    const allow = voice ? LISTEN : room.readOnly ? READ : WRITE;
    // only the recitation speaks in voice rooms; read-only rooms are the bot's
    const deny = voice ? P.Speak : room.readOnly ? P.SendMessage : 0;
    if (multi) {
      await step(`hidden ${room.key}`, () => client.channels.setPermissions(id, "default", 0, P.ViewChannel + deny));
      if (langRole) await step(`language ${room.key}`, () => client.channels.setPermissions(id, langRole, allow, deny));
    } else if (deny) {
      await step(`rights ${room.key}`, () => client.channels.setPermissions(id, "default", allow, deny));
    }
  };

  // each language's rooms
  for (const l of langs) {
    const place = (home.langs[l] ??= {});
    for (const group of LANG_LAYOUT) {
      const wanted = group.channels.filter((c) => !c.helpers || helpers > 0);
      const missing = wanted.filter((c) => !place[c.key] || !exists.has(place[c.key]));
      if (!missing.length) continue;
      const category = await step(`category ${group.category} ${l}`, () => client.servers.ensureCategory(server, t(group.category, l)));
      for (const room of missing) {
        const id = await make({ ...room, lang: l }, category, t(room.name, l), place);
        await lock(id, room, home.langRoles[l]);
      }
    }
  }

  // a server that had one language: its rooms now show only to that language's members
  if (multi && !home.split) {
    for (const l of langs) {
      for (const group of LANG_LAYOUT) {
        for (const room of group.channels) {
          const id = home.langs[l]?.[room.key];
          if (id && exists.has(id)) await lock(id, room, home.langRoles[l]);
        }
      }
    }
    home.split = true;
    made += 1;
  }
  // the recitation room was for everyone: now it is the first language's
  if (home.movedVoice) {
    if (multi) await lock(home.movedVoice, LANG_LAYOUT[2].channels[1], home.langRoles[first]);
    made += 1;
  }
  // the start room of the first two-language version: the lobby asks the language now
  if (multi && home.shared.start) {
    if (exists.has(home.shared.start)) await step("start room", () => client.channels.delete(home.shared.start));
    delete home.shared.start;
    home.chooser = null;
    made += 1;
  }

  // the reviewers' rooms
  const staff = STAFF.filter((r) => owner || !r.ownerOnly);
  if (staff.some((r) => !home.shared[r.key] || !exists.has(home.shared[r.key]))) {
    const category = await step("category staff", () => client.servers.ensureCategory(server, t("homeCatStaff", first)));
    for (const room of staff) {
      const fresh = !home.shared[room.key] || !exists.has(home.shared[room.key]);
      const id = await make(room, category, t(room.name, first), home.shared);
      if (fresh && id) {
        await step(`private ${room.key}`, () => client.channels.setPermissions(id, "default", 0, P.ViewChannel));
        if (home.role) await step(`reviewers ${room.key}`, () => client.channels.setPermissions(id, home.role, WRITE, 0));
      }
    }
  }
  store.set(server, "home", home);
  if (made) await step("rooms in order", () => order(client, server, langs, first, home));

  // the lobby asks the language
  if (multi && Object.values(home.langRoles).every(Boolean)) {
    await step("lobby", () => client.servers.rest.req("patch", `/servers/${server}`, { lobby: lobbyOf(info.lobby, langs, home.langRoles) }));
  }

  // the features, once each (what an admin changes later with /setup stays)
  const main = home.langs[first] ?? {};
  const once = (key, value) => {
    if (!store.get(server, key, null)) store.set(server, key, value);
  };
  if (main.ayat) once("auto:ayat", { channel: main.ayat, every: 720, role: null, last: 0 });
  if (main.azkar) once("auto:azkar", { channel: main.azkar, every: 360, role: null, last: 0 });
  if (main.duas) once("auto:duas", { channel: main.duas, every: 720, role: null, last: 0 });
  if (main.prayer) {
    once("adhan", { channel: main.prayer, city, country, method: 4, role: null, morningEvening: true });
    once("jumuah", { channel: main.prayer, city, country, method: 4, role: null, khutbah: false });
  }
  // the other languages get the same posts in their own rooms
  store.set(server, "mirrors", langs.slice(1).map((l) => ({ lang: l, channels: home.langs[l] ?? {} })));
  // which room speaks which language, and who chose which
  const chanlang = {};
  for (const l of langs) for (const id of Object.values(home.langs[l] ?? {})) chanlang[id] = l;
  store.set(server, "chanlang", chanlang);
  store.set(server, "langroles", multi ? home.langRoles : {});
  // member videos: an inbox and a gallery per language, one review room
  const inboxes = {};
  const galleries = {};
  for (const l of langs) {
    if (home.langs[l]?.inbox) inboxes[home.langs[l].inbox] = l;
    if (home.langs[l]?.gallery) galleries[l] = home.langs[l].gallery;
  }
  if (Object.keys(inboxes).length && home.shared.subReview) {
    store.set(server, "submissions", {
      inbox: main.inbox, gallery: main.gallery, inboxes, galleries,
      review: home.shared.subReview, reviewRole: home.role, perDay: 3,
    });
  }
  // voice: the main bot in the first language's room; helpers in the others and where people listen
  const rooms = {};
  for (const l of langs) {
    const ch = home.langs[l] ?? {};
    if (l !== first && ch.voice) rooms[ch.voice] = { mode: "always", lang: l };
    if (ch.listen) rooms[ch.listen] = { mode: "ondemand", lang: l };
  }
  store.set(server, "rooms", { ...(store.get(server, "rooms", {}) ?? {}), ...rooms });
  if (main.voice && store.get(server, "voice", null)?.channelId !== main.voice) await step("recitation", () => stationFor(server).start(main.voice));
  if (voices) await step("voices", () => voices.balance(server));
  if (main.panel && store.get(server, "panel", null)?.channel !== main.panel) await step("panel", () => panels.post(server, main.panel, true));
  for (const l of langs.slice(1)) {
    const id = home.langs[l]?.panel;
    if (id && !panels.extra(server).some((p) => p.channel === id)) await step(`panel ${l}`, () => panels.postExtra(server, id, l, true));
  }

  // the welcome in each language
  for (const l of langs) {
    const ch = home.langs[l] ?? {};
    if (!ch.welcome || home.welcome[l]) continue;
    const sent = await step(`welcome ${l}`, () => client.messages.send(ch.welcome, {
      content: t("homeWelcome", l, {
        videos: `<#${ch.videos}>`, ayat: `<#${ch.ayat}>`, azkar: `<#${ch.azkar}>`, prayer: `<#${ch.prayer}>`,
        inbox: `<#${ch.inbox}>`, gallery: `<#${ch.gallery}>`, panel: `<#${ch.panel}>`, voice: `<#${ch.voice}>`, quiz: `<#${ch.quiz}>`,
      }),
    }));
    if (sent) home.welcome[l] = sent._id ?? sent.id ?? true;
  }
  store.set(server, "home", home);

  log.info?.(`[${server}] home: ${made ? `${made} changes` : "nothing missing"} (${langs.join(", ")})`);
  const wanted = [
    ...staff.map((r) => home.shared[r.key]),
    ...langs.flatMap((l) => LANG_LAYOUT.flatMap((g) => g.channels.filter((c) => !c.helpers || helpers > 0).map((c) => home.langs[l]?.[c.key]))),
  ];
  // `channels`: the first language's rooms and the shared ones, as one map for callers
  return { ...home, channels: { ...home.shared, ...(home.langs[first] ?? {}) }, missing: wanted.filter((id) => !id) };
}

/** The lobby with the language question (what the server's managers set besides stays) */
export function lobbyOf(previous, langs, langRoles) {
  const prev = previous ?? {};
  const question = {
    id: LANGUAGE_QUESTION,
    question: langs.map((l) => t("lobbyQuestion", l)).join(" · "),
    options: langs.map((l) => ({ id: l, label: t("langName", l), role: langRoles[l] })),
  };
  return {
    ...prev,
    enabled: true,
    tagline: prev.tagline ?? langs.map((l) => t("lobbyTagline", l)).join(" · ").slice(0, 120),
    about: prev.about ?? langs.map((l) => t("lobbyAbout", l)).join("\n\n"),
    accent: prev.accent ?? "#C9A961",
    onboarding: [question, ...(prev.onboarding ?? []).filter((q) => q.id !== LANGUAGE_QUESTION)].slice(0, 5),
  };
}

/** The setting as it was before: its rooms were the first language's */
function upgrade(home, first) {
  const fresh = { shared: {}, langs: {}, role: null, langRoles: {}, welcome: {}, chooser: null };
  if (!home) return fresh;
  const out = home.langs
    ? { ...fresh, ...home, shared: { ...home.shared }, langs: { ...home.langs }, welcome: typeof home.welcome === "object" && home.welcome ? home.welcome : {} }
    : (() => {
      const o = { ...fresh, role: home.role ?? null };
      const own = {};
      for (const [key, id] of Object.entries(home.channels ?? {})) {
        if (["dailyReview", "subReview", "studio"].includes(key)) o.shared[key] = id;
        else own[key] = id;
      }
      o.langs[first] = own;
      if (home.welcome) o.welcome[first] = home.welcome;
      return o;
    })();
  // the recitation room was shared: it is the first language's now
  if (out.shared.voice) {
    out.langs[first] = { ...(out.langs[first] ?? {}), voice: out.langs[first]?.voice ?? out.shared.voice };
    out.movedVoice = out.shared.voice;
    delete out.shared.voice;
  }
  return out;
}

/**
 * Each language's categories in turn, the reviewers' last; every room in its own category
 * (the recitation room of the first two-language version sat in a start category)
 */
async function order(client, server, langs, first, home) {
  const info = await client.servers.fetch(server);
  let cats = info.categories ?? [];
  const recite = (l) => t("homeCatRecite", l);
  // the rooms of each language's recitation category, in the layout's order
  const reciteRooms = Object.fromEntries(langs.map((l) => [l, ["panel", "voice", "listen"].map((k) => home.langs[l]?.[k]).filter(Boolean)]));
  const all = new Set(Object.values(reciteRooms).flat());
  cats = cats
    .map((c) => {
      const l = langs.find((x) => recite(x) === c.title);
      const rest = (c.channels ?? []).filter((id) => !all.has(id));
      return { ...c, channels: l ? [...reciteRooms[l], ...rest] : rest };
    })
    // a category left empty by the move (the old start category) goes
    .filter((c) => c.channels.length || langs.some((l) => LANG_LAYOUT.some((g) => t(g.category, l) === c.title)) || c.title === t("homeCatStaff", first));
  const titles = [...langs.flatMap((l) => LANG_LAYOUT.map((g) => t(g.category, l))), t("homeCatStaff", first)];
  const rank = (c) => titles.indexOf(c.title);
  const sorted = [...cats].sort((a, b) => rank(a) - rank(b));
  await client.servers.rest.req("patch", `/servers/${server}`, { categories: sorted });
  // the old shared recitation room takes its language's name
  if (home.movedVoice) {
    await client.channels.edit(home.movedVoice, { name: t("homeVoiceRoom", first) }).catch(() => {});
    delete home.movedVoice;
  }
}

/**
 * A language button of the first two-language version (its message is gone with its room):
 * the member gets that language's role and loses the others'.
 * @returns the language chosen, or null
 */
export async function chooseLanguage({ client, store, server, user, lang }) {
  const roles = store.get(server, "langroles", {}) ?? {};
  if (!roles[lang]) return null;
  for (const [l, role] of Object.entries(roles)) {
    if (l !== lang && role) await client.members.removeRole(server, user, role).catch(() => {});
  }
  await client.members.addRole(server, user, roles[lang]);
  return lang;
}
