// Image posts: the text in the calm sky of a nature photo (Maher's pick, 2026-12-13, after
// studying ayah and azkar posts people share). A soft shade behind the text keeps it readable;
// the landscape shows below. Photos: assets/photos (Unsplash licence, see its README).
// Arabic in Amiri (Scheherazade New for the Uthmani text); other languages in Noto Sans, with the
// system's CJK font for Chinese. 1080 x 1350 (4:5) JPEG.
import { createCanvas, GlobalFonts, Image } from "@napi-rs/canvas";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ASSETS = fileURLToPath(new URL("../assets/", import.meta.url));
GlobalFonts.registerFromPath(`${ASSETS}fonts/Amiri-Regular.ttf`, "Amiri");
GlobalFonts.registerFromPath(`${ASSETS}fonts/Amiri-Bold.ttf`, "Amiri Bold");
// the Quran text: Scheherazade New (SIL, OFL), which places every Uthmani mark
GlobalFonts.registerFromPath(`${ASSETS}fonts/ScheherazadeNew-Medium.ttf`, "Scheherazade New");
// the meanings under the ayahs on the videos
GlobalFonts.registerFromPath(`${ASSETS}fonts/NotoSerif-Variable.ttf`, "Noto Serif");
GlobalFonts.registerFromPath(`${ASSETS}fonts/NotoSans-Regular.ttf`, "Noto Sans");
GlobalFonts.registerFromPath(`${ASSETS}fonts/NotoSans-SemiBold.ttf`, "Noto Sans SemiBold");

export const WIDTH = 1080;
export const HEIGHT = 1350;
const TEXT_WIDTH = 900;
const CJK = '"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"';
const IVORY = "#F7F3EA";
const SOFT = "rgba(247,243,234,0.84)";
const GOLD = "#E6CF98";

export const PHOTOS = ["dusk", "forest", "ridges", "rock", "sea", "snownight", "stars", "valley"];
/** The adhan's photo follows the hour */
const PRAYER_PHOTOS = { Fajr: "ridges", Dhuhr: "rock", Asr: "forest", Maghrib: "valley", Isha: "stars" };
const images = new Map();
function photo(name) {
  if (!images.has(name)) {
    const img = new Image();
    img.src = readFileSync(`${ASSETS}photos/${name}.jpg`);
    images.set(name, img);
  }
  return images.get(name);
}
/** The same text gets the same photo; different posts go round all of them */
export function photoFor(card) {
  if (card.photo && PHOTOS.includes(card.photo)) return card.photo;
  if (card.prayerKey && PRAYER_PHOTOS[card.prayerKey]) return PRAYER_PHOTOS[card.prayerKey];
  const key = JSON.stringify([card.main, card.title, card.prayer]);
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return PHOTOS[h % PHOTOS.length];
}

/** A book face for the meanings on the videos: Noto Serif (CJK for Chinese) */
export function serifFont(lang, size) {
  return lang === "zh-Hans" ? `${size}px ${CJK}, sans-serif` : `${size}px "Noto Serif", "Amiri", serif`;
}

/** A font for labels in a language: Amiri for Arabic, Noto Sans (and CJK) for the rest */
export function uiFont(lang, size, bold = false) {
  if (lang === "ar") return `${Math.round(size * 1.15)}px "${bold ? "Amiri Bold" : "Amiri"}"`;
  // Amiri after Noto Sans for the ﷺ sign; CJK for Chinese
  return `${size}px "${bold ? "Noto Sans SemiBold" : "Noto Sans"}", "Amiri", ${CJK}, sans-serif`;
}

/** hisnmuslim marks the Prophet's words with (( )): Arabic quotation marks read better */
export function tidy(text) {
  return String(text ?? "")
    .replace(/\(\(/g, "«")
    .replace(/\)\)/g, "»")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A translation as it is set on a video: a quote that opens in another ayah (or closes in one)
 * is dropped, the others become curly, apostrophes too.
 */
export function typeset(text) {
  let t = tidy(text);
  if ((t.match(/"/g) ?? []).length % 2) t = t.replace(/^"|"(?=[^"]*$)/, "").trim();
  return t
    .replace(/(^|[\s(\[—–-])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/'/g, "’")
    .replace(/ - /g, " – ");
}

// the Quran's pause (waqf) marks, alone and at the end of a word they were glued to
const PAUSE_ONLY = /^[ۖ-ۜ۟-ۤۧ-ۭ]+$/;
const PAUSE_END = /[ۖ-ۜ] $/;
/** A word stripped of its marks, for the checks below: ٱ as ا, ی/ى as ى */
const bare = (t) => t.replace(/[ً-ٰٟۖ-ۭ ]/g, "").replace(/ٱ/g, "ا");
/** Words that lead into what follows: a line never ends on one (أَلَا | بِذِكْرِ ٱللَّهِ) */
const LEADS = new Set([
  "ألا", "إن", "أن", "إنا", "إنما", "أنما", "لا", "ولا", "فلا", "من", "ومن", "فى", "في", "على", "إلى", "إلا", "ثم", "قل", "يا", "يأيها",
  "لم", "لن", "قد", "كما", "وكما", "لما", "ولما", "إذ", "وإذ", "لقد", "ولقد", "ما", "وما", "عن", "أو", "بل", "كل", "إذا", "وإذا", "فإذا", "حتى", "الذين", "والذين", "الذى", "التى", "رب", "ربنا",
]);
/** ٱللَّهِ in the genitive: it follows a word that governs it */
const isAllahGenitive = (t) => t.replace(/[ً-ٰٟ]/g, "") === "ٱلله" && /ِ$/.test(t);

/** Break text into lines that fit `width` at the context's current font */
export function wrap(g, text, width, cjk = false) {
  const lines = [];
  if (cjk) return wrapChars(g, text, width);
  // Quran pause marks and the ayah-end sign are written apart: they belong to the word before
  const words = [];
  for (const token of text.split(" ")) {
    // a pause mark sits on the last letter of its word, as in the mushaf (written apart, the
    // font draws it out of place), with a thin space after it
    if (words.length && PAUSE_ONLY.test(token)) {
      words[words.length - 1] += `${token}\u2009`;
      continue;
    }
    // so are the ayah number in its brackets or circle, the \uFDFA sign, and the name of Allah
    // after the word that governs it (\u0628\u0650\u0630\u0650\u0643\u0652\u0631\u0650 \u0671\u0644\u0644\u064E\u0651\u0647\u0650 is never split)
    const attached = /^[\u06DD\u08F0-\u08FF]+$/.test(token) || /^\uFD3F.*\uFD3E$/.test(token) || /^\u06DD[\u0660-\u0669]+$/.test(token) ||
      /^\uFDFA[.,\u060C]?$/.test(token) || isAllahGenitive(token);
    if (words.length && attached) words[words.length - 1] += ` ${token}`;
    else words.push(token);
  }
  // the best breaks over the whole text (not line by line): lines evenly full, a break after a
  // pause mark preferred, as few lines as that allows
  const w = words.map((x) => g.measureText(x).width);
  const space = g.measureText(" ").width;
  const best = [{ cost: 0, from: -1 }];
  for (let j = 1; j <= words.length; j++) {
    best[j] = { cost: Infinity, from: j - 1 };
    let len = -space;
    for (let i = j - 1; i >= 0; i--) {
      len += w[i] + space;
      if (len > width && i < j - 1) break;
      const last = j === words.length;
      const slack = Math.max(0, width - len) / width;
      let cost = best[i].cost + 1 + (last ? 0.3 : 1) * slack * slack * 4;
      if (!last && PAUSE_END.test(words[j - 1])) cost -= 1.1; // worth a line more: the meaning reads whole
      if (j - i === 1 && words.length > 3) cost += last ? 1.2 : 0.8; // one word alone on a line
      if (!last && LEADS.has(bare(words[j - 1]))) cost += 2; // a line ending on a word that leads on
      if (cost < best[j].cost) best[j] = { cost, from: i };
    }
  }
  for (let j = words.length; j > 0; j = best[j].from) lines.unshift(words.slice(best[j].from, j).join(" ").replace(/ $/, ""));
  return lines;
}

/** Chinese has no spaces: break between characters */
function wrapChars(g, text, width) {
  const lines = [];
  let line = "";
  for (const ch of Array.from(text)) {
    if (line && g.measureText(line + ch).width > width && !/[，。、；：！？）」』]/.test(ch)) {
      lines.push(line);
      line = ch === " " ? "" : ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The same number of lines, but as even as they can be: no single word alone on the last line.
 * Narrows the width step by step while the text still takes as many lines.
 */
export function balance(g, text, width, lines, cjk = false) {
  if (lines.length < 2) return lines;
  let best = lines;
  for (let w = width - 10; w > width * 0.6; w -= 10) {
    const tried = wrap(g, text, w, cjk);
    if (tried.length !== lines.length) break;
    best = tried;
  }
  return best;
}

// ---- drawing ---------------------------------------------------------------------------------

const isArabic = (s) => /[\u0600-\u06FF]/.test(s);
const probe = createCanvas(WIDTH, 10).getContext("2d");

/** A row of the text block: wrapped lines in one font */
function row(text, font, color, lead, { width = TEXT_WIDTH, cjk = false, max = 99, gap = 0 } = {}) {
  if (!text) return null;
  // a dash stays at the end of its line, never starts the next one
  text = text.replace(/ ([—–]) /g, " $1 ");
  probe.font = font;
  // Arabic: the breaks chosen over the whole text stand; other scripts are also evened out
  let lines = isArabic(text) ? wrap(probe, text, width, cjk) : balance(probe, text, width, wrap(probe, text, width, cjk), cjk);
  if (lines.length > max) lines = [...lines.slice(0, max - 1), `${lines[max - 1]}…`];
  return { lines, font, color, lead, gap, rtl: isArabic(text) };
}
/** The ayah's size on a video, and how many of its lines one screen shows */
export const SCREEN_SIZE = 88;
export const SCREEN_LINES = 3;
const letters = (t) => bare(t).replace(/[\s۝٠-٩]/g, "").length;

/**
 * A long ayah in screens of at most three lines (Maher, 2026-12-13: little text, well placed):
 * cut between words, never before a pause mark or the ayah's circle, best at a pause, the
 * screens about even. Each screen is the ayah's own words, in order.
 */
export function videoScreens(text, { size = SCREEN_SIZE, lines = SCREEN_LINES, width = 860 } = {}) {
  // words with what belongs to them (pause marks, the circle, ٱللَّهِ after its governing word)
  const units = [];
  for (const token of String(text).trim().split(/\s+/)) {
    const attached = PAUSE_ONLY.test(token) || /^۝[٠-٩]*$/.test(token) || /^[٠-٩]+$/.test(token) || isAllahGenitive(token);
    if (units.length && attached) units[units.length - 1] += ` ${token}`;
    else units.push(token);
  }
  probe.font = `${size}px "Scheherazade New"`;
  const count = (t) => wrap(probe, t, width).length;
  const out = [];
  let rest = units;
  while (rest.length) {
    const all = rest.join(" ");
    const n = count(all);
    if (n <= lines) {
      out.push(all);
      break;
    }
    const target = letters(all) / Math.ceil(n / lines);
    let best = { k: 1, score: Infinity };
    for (let k = 1; k < rest.length; k++) {
      const part = rest.slice(0, k).join(" ");
      if (count(part) > lines) break;
      const end = rest[k - 1].split(" ");
      let score = Math.abs(letters(part) - target) / target;
      if (PAUSE_ONLY.test(end.at(-1))) score -= 0.35;
      if (LEADS.has(bare(end[0]))) score += 0.6;
      if (score < best.score) best = { k, score };
    }
    out.push(rest.slice(0, best.k).join(" "));
    rest = rest.slice(best.k);
  }
  return out;
}
const heightOf = (rows) => rows.reduce((h, r) => h + r.gap + r.lines.length * r.lead, 0);

// ---- video layers (9:16) ------------------------------------------------------------------------
// The text sits in the middle of the frame (Maher, 2026-12-13), clear of the platforms' buttons on
// the right and their caption at the bottom.
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
const SAFE_TOP = 300;
const SAFE_BOTTOM = 1560;
const MIDDLE = 930; // a little above the true middle: the caption covers the bottom

/** The fixed layer: a light veil over the footage, deeper in a band behind the text */
export function renderVideoShade(style = "day", { brand = null, lang = "ar", dim = 0 } = {}) {
  const canvas = createCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  const g = canvas.getContext("2d");
  if (style === "night") {
    // a light scene (a sunset, white clouds) dimmed evenly so the white words hold, colours kept
    if (dim > 0) {
      g.fillStyle = `rgba(0,0,0,${dim.toFixed(3)})`;
      g.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    }
    // night footage is dark already: only a touch, deeper at the edges
    const edge = g.createRadialGradient(VIDEO_WIDTH / 2, MIDDLE, 300, VIDEO_WIDTH / 2, MIDDLE, 1250);
    edge.addColorStop(0, "rgba(0,0,0,0.04)");
    edge.addColorStop(1, "rgba(0,0,0,0.34)");
    g.fillStyle = edge;
    g.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    // the name, faint, far below the words: the same all through, so it lives in this layer
    if (brand) {
      g.font = uiFont(lang === "zh-Hans" ? "en" : lang, 24);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.direction = "ltr";
      g.letterSpacing = "4px";
      g.fillStyle = "rgba(255,255,255,0.42)";
      g.shadowColor = "rgba(0,0,0,0.6)";
      g.shadowBlur = 8;
      g.fillText(brand, VIDEO_WIDTH / 2, SAFE_BOTTOM - 40);
    }
    return canvas.toBuffer("image/png");
  }
  g.fillStyle = "rgba(6,14,12,0.22)";
  g.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
  const band = g.createLinearGradient(0, MIDDLE - 620, 0, MIDDLE + 620);
  band.addColorStop(0, "rgba(6,14,12,0)");
  band.addColorStop(0.5, "rgba(6,14,12,0.38)");
  band.addColorStop(1, "rgba(6,14,12,0)");
  g.fillStyle = band;
  g.fillRect(0, MIDDLE - 620, VIDEO_WIDTH, 1240);
  return canvas.toBuffer("image/png");
}

/**
 * One ayah's text, transparent, for the time it is recited.
 * @param brand  the channel's name, small under the reference (the top of the frame is covered
 *               by the platforms' tabs), or none
 */
export function renderVideoText({ lang = "ar", main, quran = true, sub = null, ref = null, brand = null, maxSize = 100 }) {
  const width = 860;
  const cjk = lang === "zh-Hans";
  let rows;
  // the ayah as large as fits, then the meaning smaller too: a meaning is never cut short
  const steps = [];
  for (let a = 100; a >= 64; a -= 4) steps.push([a, 42, 62]);
  for (let a = 60; a >= 52; a -= 4) steps.push([a, 36, 54]);
  for (const a of [52, 48, 44]) steps.push([a, 32, 47]);
  steps.push([44, 29, 42], [40, 27, 39]);
  for (const [size, subSize, subLead] of steps.filter(([s]) => s <= maxSize)) {
    rows = [
      row(quran ? String(main).trim() : tidy(main), `${size}px "${quran ? "Scheherazade New" : "Amiri Bold"}"`, IVORY, Math.round(size * (quran ? 1.95 : 1.62)), { width }),
      row(typeset(sub ?? ""), serifFont(lang, subSize), SOFT, subLead, { width: width - 20, cjk, gap: 34 }),
      row(ref, uiFont(ref && isArabic(ref) ? "ar" : lang, 36), GOLD, 60, { gap: 26 }),
      row(brand, uiFont(lang === "zh-Hans" ? "en" : lang, 28), "rgba(247,243,234,0.6)", 46, { gap: 58 }),
    ].filter(Boolean);
    if (heightOf(rows) <= SAFE_BOTTOM - SAFE_TOP) break;
  }
  const canvas = createCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  const g = canvas.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 16;
  const h = heightOf(rows);
  // centred on the middle of the frame, inside the safe area
  let y = Math.min(Math.max(SAFE_TOP, MIDDLE - h / 2), SAFE_BOTTOM - h);
  // a soft dark band behind the words, darker the more there is to read; it comes and goes with
  // the ayah, so a busy background never fights a long text
  const shade = 0.12 + 0.3 * Math.min(1, h / 1100);
  const top = Math.max(0, y - 160);
  const bottom = Math.min(VIDEO_HEIGHT, y + h + 160);
  const band = g.createLinearGradient(0, top, 0, bottom);
  band.addColorStop(0, "rgba(5,11,10,0)");
  band.addColorStop(0.22, `rgba(5,11,10,${shade.toFixed(2)})`);
  band.addColorStop(0.78, `rgba(5,11,10,${shade.toFixed(2)})`);
  band.addColorStop(1, "rgba(5,11,10,0)");
  g.shadowBlur = 0;
  g.fillStyle = band;
  g.fillRect(0, top, VIDEO_WIDTH, bottom - top);
  g.shadowBlur = 16;
  for (const [k, r] of rows.entries()) {
    if (brand && k === rows.length - 1) {
      // a short line between the reference and the name
      g.shadowBlur = 0;
      g.fillStyle = "rgba(230,207,152,0.55)";
      g.fillRect(VIDEO_WIDTH / 2 - 40, y + r.gap / 2 - 1, 80, 2);
      g.shadowBlur = 16;
    }
    y += r.gap;
    g.font = r.font;
    g.fillStyle = r.color;
    g.direction = r.rtl ? "rtl" : "ltr";
    // the name is spaced out, like a signature
    g.letterSpacing = brand && k === rows.length - 1 ? "5px" : "0px";
    for (const line of r.lines) {
      g.fillText(line, VIDEO_WIDTH / 2, y + r.lead / 2);
      y += r.lead;
    }
  }
  return canvas.toBuffer("image/png");
}

/** The ayah's size in the night style, and its screens: one line each, a few words at a time */
export const NIGHT_SIZE = 60;
export const NIGHT_LINES = 1;
/**
 * The night text is drawn on this band of the frame only and laid there: a full transparent
 * frame for each of the many short screens made the video several times slower to render.
 */
export const NIGHT_BAND = { top: 640, height: 760 };

/**
 * The night style (Maher, 2026-12-13, after two Instagram clips): a few words of the ayah at a
 * time, small, in white between ﴿ ﴾, the meaning small under it, no band behind them; only a soft
 * shadow keeps them clear of the rain and the lights. The name is faint, far below.
 */
export function renderNightText({ lang = "ar", main, sub = null }) {
  const cjk = lang === "zh-Hans";
  const ayah = row(`﴿${String(main).trim()}﴾`, `${NIGHT_SIZE}px "Scheherazade New"`, "#FFFFFF", Math.round(NIGHT_SIZE * 1.9), { width: 900 });
  const meaning = row(typeset(sub ?? ""), serifFont(lang, 30), "rgba(255,255,255,0.88)", 44, { width: 820, cjk, gap: 8 });
  // a meaning is never cut short: one longer than four small lines is left out
  const rows = [ayah, meaning && meaning.lines.length <= 4 ? meaning : null].filter(Boolean);
  const canvas = createCanvas(VIDEO_WIDTH, NIGHT_BAND.height);
  const g = canvas.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  let y = MIDDLE + 80 - heightOf(rows) / 2 - NIGHT_BAND.top;
  for (const r of rows) {
    y += r.gap;
    g.font = r.font;
    g.direction = r.rtl ? "rtl" : "ltr";
    for (const line of r.lines) {
      // two shadows: a wide soft one and a close one, so the words hold on light and dark
      g.fillStyle = r.color;
      g.shadowColor = "rgba(0,0,0,0.55)";
      g.shadowBlur = 22;
      g.fillText(line, VIDEO_WIDTH / 2, y + r.lead / 2);
      g.shadowColor = "rgba(0,0,0,0.8)";
      g.shadowBlur = 5;
      g.fillText(line, VIDEO_WIDTH / 2, y + r.lead / 2);
      y += r.lead;
    }
  }
  return canvas.toBuffer("image/png");
}

/** The photo, the shade, the rows in the sky and a small line at the foot */
function compose(name, rows, foot, lang) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const g = canvas.getContext("2d");
  const img = photo(name);
  const s = Math.max(WIDTH / img.width, HEIGHT / img.height);
  g.drawImage(img, (WIDTH - img.width * s) / 2, (HEIGHT - img.height * s) / 2, img.width * s, img.height * s);

  const h = heightOf(rows);
  const sky = HEIGHT * 0.5;
  const top = h < sky - 120 ? 110 + (sky - 110 - h) / 2 : 100;
  // dark behind the text, clear over the landscape; a lighter shade at the foot
  const end = Math.min(HEIGHT, top + h + 300);
  const shade = g.createLinearGradient(0, 0, 0, end);
  shade.addColorStop(0, "rgba(6,14,12,0.66)");
  shade.addColorStop(Math.min(0.95, (top + h) / end), "rgba(6,14,12,0.5)");
  shade.addColorStop(1, "rgba(6,14,12,0)");
  g.fillStyle = shade;
  g.fillRect(0, 0, WIDTH, end);
  const low = g.createLinearGradient(0, HEIGHT - 280, 0, HEIGHT);
  low.addColorStop(0, "rgba(6,14,12,0)");
  low.addColorStop(1, "rgba(6,14,12,0.5)");
  g.fillStyle = low;
  g.fillRect(0, HEIGHT - 280, WIDTH, 280);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.55)";
  g.shadowBlur = 14;
  let y = top;
  for (const r of rows) {
    y += r.gap;
    g.font = r.font;
    g.fillStyle = r.color;
    g.direction = r.rtl ? "rtl" : "ltr";
    for (const line of r.lines) {
      g.fillText(line, WIDTH / 2, y + r.lead / 2);
      y += r.lead;
    }
  }
  if (foot) {
    g.font = uiFont(isArabic(foot) ? "ar" : lang, 36);
    g.fillStyle = SOFT;
    g.direction = isArabic(foot) ? "rtl" : "ltr";
    g.fillText(foot, WIDTH / 2, HEIGHT - 86);
  }
  return canvas.toBuffer("image/jpeg", 88);
}

/**
 * An ayah, a dhikr or a dua.
 * @param main   the Arabic text
 * @param quran  draw it in the Quran typeface (Uthmani script)
 * @param sub    a line under it: the meaning in the server's language, or a note
 * @param subLang  the language of sub (for its font)
 * @param ref    the reference, shown in brackets
 * @param badge  a short mark after the reference, e.g. "×3"
 * @param foot   a small line at the bottom: the surah, the chapter or the post's name
 */
export function renderTextCard({ lang = "ar", main, quran = false, sub = null, subLang = lang, ref = null, badge = null, foot = null, photo: name = null }) {
  const text = quran ? String(main).trim() : tidy(main);
  const cjk = subLang === "zh-Hans";
  const tail = [ref ? `[ ${ref} ]` : null, badge].filter(Boolean).join("  ·  ");
  let rows;
  // the largest size at which everything stays in the upper part of the photo
  for (let size = 76; size >= 38; size -= 4) {
    rows = [
      row(text, `${size}px "${quran ? "Scheherazade New" : "Amiri Bold"}"`, IVORY, Math.round(size * (quran ? 1.95 : 1.62))),
      row(tidy(sub ?? ""), uiFont(subLang, size > 56 ? 36 : 32), SOFT, size > 56 ? 56 : 50, { width: TEXT_WIDTH - 40, cjk, max: 6, gap: 22 }),
      row(tail, uiFont(ref && isArabic(ref) ? "ar" : lang, 38), GOLD, 64, { gap: 20 }),
    ].filter(Boolean);
    if (heightOf(rows) <= HEIGHT * 0.62) break;
  }
  return compose(photoFor({ photo: name, main: text }), rows, foot, lang);
}

/** The adhan: its name large, the time and the place; the photo follows the hour */
export function renderAdhanCard({ lang, kicker, prayer, time, place, prayerKey = null, foot = "حَيَّ عَلَى الصَّلَاة", photo: name = null }) {
  const rows = [
    row(kicker, uiFont(lang, 42), SOFT, 70),
    row(prayer, uiFont(lang, 116, true), IVORY, 160, { gap: 6 }),
    row(time, `72px "Noto Sans SemiBold"`, GOLD, 100, { gap: 8 }),
    row(place, uiFont(lang, 40), SOFT, 62),
  ].filter(Boolean);
  return compose(photoFor({ photo: name, prayerKey, prayer }), rows, foot, lang);
}

/** A short list: the Friday sunnahs */
export function renderListCard({ lang, title, subtitle = null, items, closing = null, foot = null, photo: name = null }) {
  const cjk = lang === "zh-Hans";
  let rows;
  for (let size = 40; size >= 28; size -= 2) {
    rows = [
      row(title, uiFont(lang, size + 30, true), IVORY, size + 56, { cjk }),
      row(subtitle, uiFont(lang, size - 4), GOLD, size + 20, { cjk, gap: 6 }),
      ...items.map((item, k) => row(item, uiFont(lang, size), IVORY, size + 22, { width: TEXT_WIDTH - 60, cjk, gap: k ? 10 : 30 })),
      row(closing, uiFont(lang, size - 4), SOFT, size + 18, { cjk, gap: 30 }),
    ].filter(Boolean);
    if (heightOf(rows) <= HEIGHT * 0.66) break;
  }
  return compose(photoFor({ photo: name, title }), rows, foot, lang);
}

/** Any card a view describes: { kind: "adhan" | "list" } or a text card */
export function render(card) {
  if (card.kind === "adhan") return renderAdhanCard(card);
  if (card.kind === "list") return renderListCard(card);
  return renderTextCard(card);
}
