// Image cards: a dhikr, a dua or an ayah drawn on paper in the Amiri typeface, so it reads
// like a printed page in any client and any theme. Flat colours, thin borders, small radii.
// Only Arabic is drawn on a card; everything in the reader's language stays in the embed.
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { fileURLToPath } from "node:url";

const FONTS = fileURLToPath(new URL("../assets/fonts/", import.meta.url));
GlobalFonts.registerFromPath(`${FONTS}Amiri-Regular.ttf`, "Amiri");
GlobalFonts.registerFromPath(`${FONTS}Amiri-Bold.ttf`, "Amiri Bold");
GlobalFonts.registerFromPath(`${FONTS}AmiriQuran-Regular.ttf`, "Amiri Quran");

const PAPER = "#FBF7EC";
const INK = "#1F2A24";
const GREEN = "#2E7D5B";
const GOLD = "#B8893B";
const MUTED = "#7A7468";

const WIDTH = 1200;
const SIDE = 110; // text margin left and right
const MAX_TEXT_HEIGHT = 1500;

/** hisnmuslim marks the Prophet's words with (( )): Arabic quotation marks read better */
export function tidy(text) {
  return String(text ?? "")
    .replace(/\(\(/g, "«")
    .replace(/\)\)/g, "»")
    .replace(/\s+/g, " ")
    .trim();
}

/** Break text into lines that fit `width` at the context's current font */
export function wrap(g, text, width) {
  const lines = [];
  let line = "";
  // Quran pause marks and the ayah-end sign are written apart: they belong to the word before
  const words = [];
  for (const token of text.split(" ")) {
    if (words.length && /^[\u06D6-\u06ED\u08F0-\u08FF]+$/.test(token)) words[words.length - 1] += ` ${token}`;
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

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** A short gold rule with a small dot in the middle */
function divider(g, y) {
  const cx = WIDTH / 2;
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx - 140, y);
  g.lineTo(cx - 16, y);
  g.moveTo(cx + 16, y);
  g.lineTo(cx + 140, y);
  g.stroke();
  g.fillStyle = GOLD;
  g.beginPath();
  g.arc(cx, y, 5, 0, Math.PI * 2);
  g.fill();
}

/**
 * The card as PNG bytes.
 * @param text   the Arabic text (dhikr, dua or ayah)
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
  let size = 50;
  let lines;
  let lineHeight;
  for (; size >= 26; size -= 2) {
    probe.font = `${size}px "${face}"`;
    lines = wrap(probe, body, WIDTH - SIDE * 2);
    lineHeight = Math.round(size * (quran ? 2.1 : 1.85));
    if (lines.length * lineHeight <= MAX_TEXT_HEIGHT) break;
  }

  const top = title ? 190 : 110;
  const textHeight = lines.length * lineHeight;
  const bottom = (note ? 70 : 0) + (badge ? 90 : 0) + 80;
  const height = Math.max(520, top + textHeight + bottom);

  const canvas = createCanvas(WIDTH, height);
  const g = canvas.getContext("2d");
  g.fillStyle = PAPER;
  g.fillRect(0, 0, WIDTH, height);
  g.strokeStyle = GOLD;
  g.lineWidth = 3;
  roundRect(g, 26, 26, WIDTH - 52, height - 52, 10);
  g.stroke();
  g.lineWidth = 1;
  roundRect(g, 38, 38, WIDTH - 76, height - 76, 7);
  g.stroke();

  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";

  if (title) {
    g.fillStyle = GREEN;
    g.font = `42px "Amiri Bold"`;
    g.fillText(title, WIDTH / 2, 100);
    divider(g, 148);
  }

  // the text, centred as a block in the space between heading and footer
  const free = height - top - bottom;
  let y = top + Math.max(0, (free - textHeight) / 2) + lineHeight / 2;
  g.fillStyle = INK;
  g.font = `${size}px "${face}"`;
  for (const line of lines) {
    g.fillText(line, WIDTH / 2, y);
    y += lineHeight;
  }

  let footer = height - 80;
  if (badge) {
    g.font = `34px "Amiri Bold"`;
    const w = Math.max(110, g.measureText(badge).width + 56);
    footer -= 46;
    g.strokeStyle = GOLD;
    g.lineWidth = 2;
    roundRect(g, WIDTH / 2 - w / 2, footer - 30, w, 60, 8);
    g.stroke();
    g.fillStyle = GREEN;
    g.direction = "ltr";
    g.fillText(badge, WIDTH / 2, footer + 2);
    g.direction = "rtl";
    footer -= 40;
  }
  if (note) {
    g.fillStyle = MUTED;
    g.font = `30px "Amiri"`;
    g.fillText(note, WIDTH / 2, height - (badge ? 190 : 100));
  }

  return canvas.toBuffer("image/png");
}
