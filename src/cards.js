// Image cards: azkar, duas, ayahs, prayer times, the adhan and Friday, drawn in one style:
// deep green, a gold frame and an eight-pointed star motif in the margin, ivory text.
// Flat colours, thin lines, small radii; no gradients, no cross shapes.
// Arabic is drawn in Amiri (Amiri Quran for the Uthmani text); labels in the server's other
// languages in Noto Sans, with the system's CJK font for Chinese.
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { fileURLToPath } from "node:url";

const FONTS = fileURLToPath(new URL("../assets/fonts/", import.meta.url));
GlobalFonts.registerFromPath(`${FONTS}Amiri-Regular.ttf`, "Amiri");
GlobalFonts.registerFromPath(`${FONTS}Amiri-Bold.ttf`, "Amiri Bold");
GlobalFonts.registerFromPath(`${FONTS}AmiriQuran-Regular.ttf`, "Amiri Quran");
GlobalFonts.registerFromPath(`${FONTS}NotoSans-Regular.ttf`, "Noto Sans");
GlobalFonts.registerFromPath(`${FONTS}NotoSans-SemiBold.ttf`, "Noto Sans SemiBold");

export const PALETTE = {
  bg: "#0C3A2D", // the card
  motif: "#155241", // the star pattern in the margin
  panel: "#0F4334", // the page inside the frame
  tile: "#13503E", // a prayer tile
  tileNext: "#1B6A51", // the next prayer
  gold: "#D2AE5A",
  goldSoft: "#8F7B48",
  ivory: "#F5EEDC",
  muted: "#A9C6B7",
};
const C = PALETTE;

const WIDTH = 1200;
const BAND = 62; // the patterned margin
const SIDE = 120; // text margin left and right
const MAX_TEXT_HEIGHT = 1500;
const CJK = '"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"';

/** A font for labels in a language: Amiri for Arabic, Noto Sans (and CJK) for the rest */
export function uiFont(lang, size, bold = false) {
  if (lang === "ar") return `${Math.round(size * 1.12)}px "${bold ? "Amiri Bold" : "Amiri"}"`;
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

/** Break text into lines that fit `width` at the context's current font */
export function wrap(g, text, width, cjk = false) {
  const lines = [];
  let line = "";
  if (cjk) return wrapChars(g, text, width);
  // Quran pause marks and the ayah-end sign are written apart: they belong to the word before
  const words = [];
  for (const token of text.split(" ")) {
    // so is the ayah number in its brackets
    const attached = /^[\u06D6-\u06ED\u08F0-\u08FF]+$/.test(token) || /^\uFD3F.*\uFD3E$/.test(token);
    if (words.length && attached) words[words.length - 1] += ` ${token}`;
    else words.push(token);
  }
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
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

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** The eight-pointed star (two squares, one turned by 45°) */
function star(g, cx, cy, r) {
  g.beginPath();
  for (const turn of [0, Math.PI / 4]) {
    for (let k = 0; k < 4; k++) {
      const a = turn + Math.PI / 4 + (k * Math.PI) / 2;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  }
}

function diamond(g, cx, cy, r) {
  g.beginPath();
  g.moveTo(cx, cy - r);
  g.lineTo(cx + r, cy);
  g.lineTo(cx, cy + r);
  g.lineTo(cx - r, cy);
  g.closePath();
}

/** Background, star pattern in the margin, gold frame and the inner page; returns the context */
function base(width, height) {
  const canvas = createCanvas(width, height);
  const g = canvas.getContext("2d");
  g.fillStyle = C.bg;
  g.fillRect(0, 0, width, height);
  // the pattern, drawn everywhere and then covered by the page
  g.strokeStyle = C.motif;
  g.lineWidth = 1.5;
  const step = 52;
  for (let y = step / 2; y < height + step; y += step) {
    for (let x = step / 2; x < width + step; x += step) {
      star(g, x, y, 15);
      g.stroke();
    }
  }
  // the page
  g.fillStyle = C.panel;
  roundRect(g, BAND, BAND, width - BAND * 2, height - BAND * 2, 10);
  g.fill();
  g.strokeStyle = C.gold;
  g.lineWidth = 2.5;
  g.stroke();
  g.strokeStyle = C.goldSoft;
  g.lineWidth = 1;
  roundRect(g, BAND + 12, BAND + 12, width - BAND * 2 - 24, height - BAND * 2 - 24, 6);
  g.stroke();
  // small gold diamonds on the frame's corners
  g.fillStyle = C.gold;
  for (const [x, y] of [[BAND, BAND], [width - BAND, BAND], [BAND, height - BAND], [width - BAND, height - BAND]]) {
    diamond(g, x, y, 10);
    g.fill();
  }
  // an outer hairline
  g.strokeStyle = C.goldSoft;
  g.lineWidth = 1;
  roundRect(g, 14, 14, width - 28, height - 28, 12);
  g.stroke();
  return { canvas, g };
}

/** A gold star over a heading, and the rule under it */
function ornament(g, cx, y) {
  g.strokeStyle = C.gold;
  g.lineWidth = 2;
  star(g, cx, y, 16);
  g.stroke();
  g.fillStyle = C.gold;
  diamond(g, cx, y, 4);
  g.fill();
}

function divider(g, cx, y, half = 150) {
  g.strokeStyle = C.gold;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(cx - half, y);
  g.lineTo(cx - 18, y);
  g.moveTo(cx + 18, y);
  g.lineTo(cx + half, y);
  g.stroke();
  g.fillStyle = C.gold;
  diamond(g, cx, y, 6);
  g.fill();
}

function pill(g, text, cx, cy, font, color = C.gold) {
  g.font = font;
  const w = Math.max(120, g.measureText(text).width + 60);
  g.strokeStyle = C.gold;
  g.lineWidth = 2;
  roundRect(g, cx - w / 2, cy - 30, w, 60, 8);
  g.stroke();
  g.fillStyle = color;
  g.fillText(text, cx, cy + 2);
}

const png = (canvas) => canvas.toBuffer("image/png");

/**
 * A dhikr, a dua or an ayah.
 * @param text   the Arabic text
 * @param title  an Arabic heading, or none
 * @param note   a small Arabic line under the text (a reference), or none
 * @param badge  a short neutral mark at the bottom, e.g. "×3", or none
 * @param quran  draw the text in the Quran typeface (Uthmani script)
 */
export function renderCard({ text, title = null, note = null, badge = null, quran = false }) {
  const body = quran ? String(text).trim() : tidy(text);
  const face = quran ? "Amiri Quran" : "Amiri";
  const probe = createCanvas(WIDTH, 100).getContext("2d");
  probe.direction = "rtl";

  // the largest size at which the whole text fits
  let size = 52;
  let lines;
  let lineHeight;
  for (; size >= 26; size -= 2) {
    probe.font = `${size}px "${face}"`;
    lines = wrap(probe, body, WIDTH - SIDE * 2);
    lineHeight = Math.round(size * (quran ? 2.15 : 1.85));
    if (lines.length * lineHeight <= MAX_TEXT_HEIGHT) break;
  }

  const top = title ? 250 : 150;
  const textHeight = lines.length * lineHeight;
  const bottom = (note ? 70 : 0) + (badge ? 90 : 0) + 110;
  const height = Math.max(560, top + textHeight + bottom);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";

  if (title) {
    ornament(g, cx, 122);
    g.fillStyle = C.gold;
    g.font = '44px "Amiri Bold"';
    g.fillText(title, cx, 172);
    divider(g, cx, 218);
  } else {
    ornament(g, cx, 116);
  }

  const free = height - top - bottom;
  let y = top + Math.max(0, (free - textHeight) / 2) + lineHeight / 2;
  g.fillStyle = C.ivory;
  g.font = `${size}px "${face}"`;
  for (const line of lines) {
    g.fillText(line, cx, y);
    y += lineHeight;
  }

  if (note) {
    g.fillStyle = C.muted;
    g.font = '30px "Amiri"';
    g.fillText(note, cx, height - (badge ? 210 : 122));
  }
  if (badge) {
    g.direction = "ltr";
    pill(g, badge, cx, height - 140, '34px "Amiri Bold"');
  }
  return png(canvas);
}

/**
 * Prayer times of a city.
 * @param rows  [{ label, time, next }] in the order of the day
 */
export function renderPrayerCard({ lang, title, subtitle, rows, nextLine }) {
  const rtl = lang === "ar";
  const cols = 3;
  const tileH = 178;
  const gap = 26;
  const inner = WIDTH - SIDE * 2 + 40;
  const tileW = (inner - gap * (cols - 1)) / cols;
  const gridTop = 300;
  const gridRows = Math.ceil(rows.length / cols);
  const height = gridTop + gridRows * tileH + (gridRows - 1) * gap + (nextLine ? 210 : 140);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = rtl ? "rtl" : "ltr";
  g.textAlign = "center";
  g.textBaseline = "middle";

  ornament(g, cx, 122);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 44, true);
  g.fillText(fit(g, title, inner), cx, 178);
  if (subtitle) {
    g.fillStyle = C.muted;
    g.font = uiFont(lang, 27);
    g.fillText(fit(g, subtitle, inner), cx, 234);
  }

  const left = (WIDTH - inner) / 2;
  rows.forEach((r, k) => {
    const col = k % cols;
    const line = Math.floor(k / cols);
    const x = rtl ? left + (cols - 1 - col) * (tileW + gap) : left + col * (tileW + gap);
    const y = gridTop + line * (tileH + gap);
    g.fillStyle = r.next ? C.tileNext : C.tile;
    roundRect(g, x, y, tileW, tileH, 8);
    g.fill();
    g.strokeStyle = r.next ? C.gold : C.goldSoft;
    g.lineWidth = r.next ? 2.5 : 1;
    g.stroke();
    g.fillStyle = r.next ? C.gold : C.muted;
    g.font = uiFont(lang, 30, r.next);
    g.fillText(fit(g, r.label, tileW - 30), x + tileW / 2, y + 52);
    g.fillStyle = C.ivory;
    g.font = '60px "Noto Sans SemiBold"';
    g.direction = "ltr";
    g.fillText(r.time, x + tileW / 2, y + 116);
    g.direction = rtl ? "rtl" : "ltr";
    if (r.next) {
      g.fillStyle = C.gold;
      diamond(g, x + tileW / 2, y + tileH - 16, 5);
      g.fill();
    }
  });

  if (nextLine) {
    const y = height - 152;
    divider(g, cx, y - 34, 110);
    g.fillStyle = C.ivory;
    g.font = uiFont(lang, 32, true);
    g.fillText(fit(g, nextLine, inner), cx, y + 18);
  }
  return png(canvas);
}

/** "It is time for the Asr prayer": the adhan notice */
export function renderAdhanCard({ lang, kicker, prayer, time, place }) {
  const height = 640;
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = lang === "ar" ? "rtl" : "ltr";
  g.textAlign = "center";
  g.textBaseline = "middle";
  ornament(g, cx, 128);
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 34);
  g.fillText(fit(g, kicker, WIDTH - SIDE * 2), cx, 196);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 96, true);
  g.fillText(fit(g, prayer, WIDTH - SIDE * 2), cx, 300);
  divider(g, cx, 392);
  g.fillStyle = C.ivory;
  g.direction = "ltr";
  g.font = '58px "Noto Sans SemiBold"';
  g.fillText(time, cx, 460);
  g.direction = lang === "ar" ? "rtl" : "ltr";
  g.fillStyle = C.muted;
  g.font = uiFont(lang, 32);
  g.fillText(fit(g, place, WIDTH - SIDE * 2), cx, 530);
  return png(canvas);
}

/** A heading and a list of short points, e.g. the sunnahs of Friday */
export function renderListCard({ lang, title, subtitle = null, items, closing = null }) {
  const rtl = lang === "ar";
  const cjk = lang === "zh-Hans";
  const probe = createCanvas(WIDTH, 100).getContext("2d");
  probe.direction = rtl ? "rtl" : "ltr";
  const textWidth = WIDTH - SIDE * 2 - 50;
  const size = 34;
  const lineHeight = Math.round(size * (rtl ? 1.75 : 1.5));
  probe.font = uiFont(lang, size);
  const blocks = items.map((item) => wrap(probe, item, textWidth, cjk));
  const listHeight = blocks.reduce((sum, b) => sum + b.length * lineHeight + 26, 0);
  const top = subtitle ? 300 : 260;
  const height = top + listHeight + (closing ? 170 : 110);
  const { canvas, g } = base(WIDTH, height);
  const cx = WIDTH / 2;
  g.direction = rtl ? "rtl" : "ltr";
  g.textBaseline = "middle";
  g.textAlign = "center";
  ornament(g, cx, 122);
  g.fillStyle = C.gold;
  g.font = uiFont(lang, 48, true);
  g.fillText(fit(g, title, WIDTH - SIDE * 2), cx, 180);
  divider(g, cx, 232);
  if (subtitle) {
    g.fillStyle = C.muted;
    g.font = uiFont(lang, 28);
    g.fillText(fit(g, subtitle, WIDTH - SIDE * 2), cx, 270);
  }

  g.textAlign = rtl ? "right" : "left";
  const edge = rtl ? WIDTH - SIDE : SIDE;
  const textX = rtl ? edge - 46 : edge + 46;
  let y = top + 10 + lineHeight / 2;
  for (const lines of blocks) {
    g.fillStyle = C.gold;
    diamond(g, rtl ? edge - 12 : edge + 12, y, 8);
    g.fill();
    g.fillStyle = C.ivory;
    g.font = uiFont(lang, size);
    for (const line of lines) {
      g.fillText(line, textX, y);
      y += lineHeight;
    }
    y += 26;
  }
  if (closing) {
    g.textAlign = "center";
    divider(g, cx, height - 168, 110);
    g.fillStyle = C.gold;
    g.font = uiFont(lang, 32, true);
    g.fillText(fit(g, closing, WIDTH - SIDE * 2), cx, height - 120);
  }
  return png(canvas);
}

/** Shorten a single line to fit */
function fit(g, text, width) {
  text = String(text ?? "");
  if (g.measureText(text).width <= width) return text;
  while (text.length > 1 && g.measureText(`${text}…`).width > width) text = text.slice(0, -1);
  return `${text}…`;
}

/** Any card a view describes: { kind: "prayer" | "adhan" | "list" } or a text card */
export function render(card) {
  if (card.kind === "prayer") return renderPrayerCard(card);
  if (card.kind === "adhan") return renderAdhanCard(card);
  if (card.kind === "list") return renderListCard(card);
  return renderCard(card);
}
