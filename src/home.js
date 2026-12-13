// A whole Quran server in one command (Maher, 2026-12-13): the bot is for any server that adds
// it, so /setup server builds, in the server it is run in, everything below, and run again it
// adds only what is missing. (The bot's own server, QURAN_HOME_SERVER, is built the same way at
// each start, with one more room: the daily video's review.)
//
// In more than one language (Maher, 2026-12-13: "English people see everything in English,
// Arabic people in Arabic"): a member picks a language with a button in the start room, gets
// that language's role, and sees that language's rooms only; every post, panel, video reply and
// command answer there is in that language. The recitation room is shared.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, Permissions } from "@zrzur/sdk/bot";
import { LANGS, t } from "./i18n.js";

const P = Permissions;
const READ = P.ViewChannel + P.ReadMessageHistory;
const WRITE = READ + P.SendMessage + P.SendEmbeds + P.UploadFiles + P.React;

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
    channels: [{ key: "panel", name: "homePanelRoom", readOnly: true }],
  },
];

/** Rooms for everyone: the start room (with more than one language) and the recitation */
const SHARED = [
  { key: "start", name: "homeStartRoom", readOnly: true, multi: true },
  { key: "voice", name: "homeVoiceRoom", type: "Voice" },
];
/** The reviewers' rooms, in the server's first language */
const STAFF = [
  { key: "dailyReview", name: "homeDailyReviewRoom", ownerOnly: true },
  { key: "subReview", name: "homeSubReviewRoom" },
];

/** Every room of a one-language server */
export const LAYOUT = [...LANG_LAYOUT, { category: "homeCatRecite", channels: [SHARED[1]] }, { category: "homeCatStaff", channels: STAFF }];

/** A name in two languages, as short as a room name must be (32) */
const both = (key, langs) => {
  const full = langs.map((l) => t(key, l)).join(" · ");
  return full.length <= 32 ? full : t(key, langs[0]);
};

/**
 * Build what is missing in a server and switch its features on.
 * @param langs  the languages, the first one the server's own; one language: no language roles
 * @returns the home setting: { shared: {key: id}, langs: {lang: {key: id}}, role, langRoles, missing }
 */
export async function buildHome({
  client, store, server, me, panels, stationFor, log = console,
  lang: asked = null, langs: askedLangs = null, city = "Makkah", country = "Saudi Arabia", owner = false,
}) {
  const first = store.get(server, "lang", null) ?? asked ?? askedLangs?.[0] ?? "ar";
  const langs = [...new Set([first, ...(askedLangs ?? []).filter((l) => LANGS.includes(l))])];
  const multi = langs.length > 1;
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
    made += 1;
    // the bot may always write, post files and speak in its rooms
    await step(`rights ${room.key}`, () => client.channels.setMemberPermissions(newId, me, WRITE + (room.type === "Voice" ? P.Connect + P.Speak : 0)));
    return newId;
  };
  const lock = async (id, room, { hidden = false, langRole = null } = {}) => {
    if (!id) return;
    if (hidden) {
      // only the language's members (or the reviewers) see it
      await step(`hidden ${room.key}`, () => client.channels.setPermissions(id, "default", 0, P.ViewChannel));
      if (langRole) await step(`language ${room.key}`, () => client.channels.setPermissions(id, langRole, room.readOnly ? READ : WRITE, room.readOnly ? P.SendMessage : 0));
    } else if (room.readOnly) {
      await step(`read-only ${room.key}`, () => client.channels.setPermissions(id, "default", READ, P.SendMessage));
    } else if (room.type === "Voice") {
      // listen only: the recitation is the only voice
      await step(`listen-only ${room.key}`, () => client.channels.setPermissions(id, "default", P.ViewChannel + P.Connect, P.Speak));
    }
  };

  // for everyone: the start room (several languages) and the recitation
  const shared = SHARED.filter((r) => multi || !r.multi);
  if (shared.some((r) => !home.shared[r.key] || !exists.has(home.shared[r.key]))) {
    const category = await step("category start", () => client.servers.ensureCategory(server, multi ? both("homeCatStart", langs) : t("homeCatRecite", first)));
    for (const room of shared) {
      const fresh = !home.shared[room.key] || !exists.has(home.shared[room.key]);
      const id = await make(room, category, multi ? both(room.key === "voice" ? "homeVoiceShort" : room.name, langs) : t(room.name, first), home.shared);
      if (fresh) await lock(id, room);
    }
  }

  // each language's rooms
  for (const l of langs) {
    const place = (home.langs[l] ??= {});
    for (const group of LANG_LAYOUT) {
      const missing = group.channels.filter((c) => !place[c.key] || !exists.has(place[c.key]));
      if (!missing.length) continue;
      const category = await step(`category ${group.category} ${l}`, () => client.servers.ensureCategory(server, t(group.category, l)));
      for (const room of missing) {
        const id = await make({ ...room, lang: l }, category, t(room.name, l), place);
        await lock(id, room, { hidden: multi, langRole: home.langRoles[l] });
      }
    }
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
  // a server that had one language: its rooms now show only to that language's members
  if (multi && !home.split) {
    for (const l of langs) {
      for (const group of LANG_LAYOUT) {
        for (const room of group.channels) {
          const id = home.langs[l]?.[room.key];
          if (id && exists.has(id)) await lock(id, room, { hidden: true, langRole: home.langRoles[l] });
        }
      }
    }
    // the shared recitation room gets a name in each language
    if (home.shared.voice) await step("voice name", () => client.channels.edit(home.shared.voice, { name: both("homeVoiceShort", langs) }));
    home.split = true;
    made += 1;
  }
  store.set(server, "home", home);
  if (made) await step("category order", () => orderCategories(client, server, langs, first, multi, multi ? shared.map((r) => home.shared[r.key]).filter(Boolean) : []));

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
  const voice = home.shared.voice;
  if (voice && store.get(server, "voice", null)?.channelId !== voice) await step("recitation", () => stationFor(server).start(voice));
  if (main.panel && store.get(server, "panel", null)?.channel !== main.panel) await step("panel", () => panels.post(server, main.panel, true));
  for (const l of langs.slice(1)) {
    const id = home.langs[l]?.panel;
    if (id && !panels.extra(server).some((p) => p.channel === id)) await step(`panel ${l}`, () => panels.postExtra(server, id, l, true));
  }

  // the welcome in each language, and the language buttons in the start room
  for (const l of langs) {
    const ch = home.langs[l] ?? {};
    if (!ch.welcome || home.welcome[l]) continue;
    const sent = await step(`welcome ${l}`, () => client.messages.send(ch.welcome, {
      content: t("homeWelcome", l, {
        videos: `<#${ch.videos}>`, ayat: `<#${ch.ayat}>`, azkar: `<#${ch.azkar}>`, prayer: `<#${ch.prayer}>`,
        inbox: `<#${ch.inbox}>`, gallery: `<#${ch.gallery}>`, panel: `<#${ch.panel}>`, voice: `<#${voice}>`, quiz: `<#${ch.quiz}>`,
      }),
    }));
    if (sent) home.welcome[l] = sent._id ?? sent.id ?? true;
  }
  if (multi && home.shared.start && !home.chooser) {
    const sent = await step("language buttons", () => client.messages.send(home.shared.start, chooserMessage(langs)));
    if (sent) home.chooser = sent._id ?? sent.id ?? true;
  }
  store.set(server, "home", home);

  log.info?.(`[${server}] home: ${made ? `${made} rooms made` : "nothing missing"} (${langs.join(", ")})`);
  const wanted = [
    ...shared.map((r) => home.shared[r.key]),
    ...staff.map((r) => home.shared[r.key]),
    ...langs.flatMap((l) => LANG_LAYOUT.flatMap((g) => g.channels.map((c) => home.langs[l]?.[c.key]))),
  ];
  // `channels`: the first language's rooms and the shared ones, as one map for callers
  return { ...home, channels: { ...home.shared, ...(home.langs[first] ?? {}) }, missing: wanted.filter((id) => !id) };
}

/** The start room's message: a word in each language and one button per language */
export function chooserMessage(langs) {
  return {
    content: langs.map((l) => t("homeChoose", l)).join("\n\n"),
    components: [
      new ActionRowBuilder().addComponents(
        ...langs.map((l) => new ButtonBuilder().setCustomId(`lang:${l}`).setLabel(t("langName", l)).setStyle(ButtonStyle.Primary)),
      ),
    ],
  };
}

/** The setting as it was before languages: its rooms were the first language's */
function upgrade(home, first) {
  const fresh = { shared: {}, langs: {}, role: null, langRoles: {}, welcome: {}, chooser: null };
  if (!home) return fresh;
  if (home.langs) return { ...fresh, ...home, welcome: typeof home.welcome === "object" && home.welcome ? home.welcome : {} };
  const out = { ...fresh, role: home.role ?? null };
  const own = {};
  for (const [key, id] of Object.entries(home.channels ?? {})) {
    if (["voice", "dailyReview", "subReview"].includes(key)) out.shared[key] = id;
    else own[key] = id;
  }
  out.langs[first] = own;
  if (home.welcome) out.welcome[first] = home.welcome;
  return out;
}

/** Start first, then each language's categories in turn, the reviewers' last */
async function orderCategories(client, server, langs, first, multi, sharedIds = []) {
  const info = await client.servers.fetch(server);
  let cats = info.categories ?? [];
  // the rooms for everyone sit in the start category
  const startTitle = both("homeCatStart", langs);
  if (sharedIds.length && cats.some((c) => c.title === startTitle)) {
    cats = cats.map((c) => ({
      ...c,
      channels: c.title === startTitle
        ? [...sharedIds, ...(c.channels ?? []).filter((id) => !sharedIds.includes(id))]
        : (c.channels ?? []).filter((id) => !sharedIds.includes(id)),
    }));
  }
  const titles = [
    ...(multi ? [both("homeCatStart", langs)] : []),
    ...langs.flatMap((l) => LANG_LAYOUT.map((g) => t(g.category, l))),
    ...(multi ? [] : [t("homeCatRecite", first)]),
    t("homeCatStaff", first),
  ];
  const rank = (c) => titles.indexOf(c.title);
  const sorted = [...cats].sort((a, b) => rank(a) - rank(b));
  if (!sharedIds.length && sorted.every((c, k) => c === cats[k])) return;
  await client.servers.rest.req("patch", `/servers/${server}`, { categories: sorted });
}

/**
 * A language button: the member gets that language's role and loses the others'.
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
