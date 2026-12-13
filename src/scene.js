// What a clip shows, roughly, from its light and colours: a few frames, shrunk to 32 x 56
// pixels, are counted by hue and brightness. Good enough to tell night from day, sea and sky
// from green land, rock and sand from cloud; no picture leaves the machine.
import { spawn } from "node:child_process";
import { duration } from "./video.js";

const W = 32;
const H = 56;

/** The frames as raw RGB, `count` of them spread over the clip */
async function frames(file, { ffmpeg, ffprobe, count = 6 }) {
  const seconds = await duration(file, ffprobe).catch(() => 10);
  const step = Math.max(0.5, seconds / (count + 1));
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpeg, ["-v", "error", "-i", file, "-vf", `fps=1/${step.toFixed(3)},scale=${W}:${H}`, "-frames:v", String(count), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    const chunks = [];
    p.stdout.on("data", (c) => chunks.push(c));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`ffmpeg ${code}`))));
  });
}

/** Shares of the pixels by kind, the top half (sky) and the bottom half (ground) apart */
export function measure(raw) {
  const kinds = () => ({ dark: 0, white: 0, blue: 0, green: 0, warm: 0, grey: 0, n: 0, light: 0 });
  const top = kinds();
  const bottom = kinds();
  const px = W * H;
  for (let k = 0; k + 2 < raw.length; k += 3) {
    const r = raw[k] / 255, g = raw[k + 1] / 255, b = raw[k + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (max !== min) {
      if (max === r) h = 60 * (((g - b) / (max - min)) % 6);
      else if (max === g) h = 60 * ((b - r) / (max - min) + 2);
      else h = 60 * ((r - g) / (max - min) + 4);
    }
    if (h < 0) h += 360;
    const row = Math.floor(((k / 3) % px) / W);
    const t = row < H / 2 ? top : bottom;
    t.n += 1;
    t.light += l;
    if (l < 0.16) t.dark += 1;
    else if (l > 0.78 && s < 0.25) t.white += 1;
    else if (s < 0.16) t.grey += 1;
    else if (h >= 170 && h < 260) t.blue += 1;
    else if (h >= 65 && h < 170) t.green += 1;
    else if (h < 50 || h >= 330) t.warm += 1;
    else t.grey += 1;
  }
  const share = (t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== "n").map(([k, v]) => [k, t.n ? v / t.n : 0]));
  return { top: share(top), bottom: share(bottom) };
}

/** The scene's theme: a key of THEMED (src/passages.js) */
export function themeOf({ top, bottom }) {
  const all = (k) => (top[k] + bottom[k]) / 2;
  const light = all("light");
  if (light < 0.2 || all("dark") > 0.55) return "night";
  if (all("green") > 0.28 || bottom.green > 0.35) return "green";
  if (bottom.blue > 0.3) return "water";
  if (top.white + top.grey > 0.6 && light > 0.45) return "clouds";
  if (bottom.warm + bottom.grey > 0.5 && top.blue + top.white + top.grey > 0.4) return "mountains";
  if (top.blue > 0.4) return "sky";
  if (top.warm > 0.3 && light > 0.35) return "light";
  if (bottom.warm + bottom.grey > 0.5) return "mountains";
  return "sky";
}

/** The theme of a clip file, or null when it cannot be read */
export async function sceneOf(file, { ffmpeg = "ffmpeg", ffprobe = "ffprobe" } = {}) {
  try {
    const raw = await frames(file, { ffmpeg, ffprobe });
    if (!raw.length) return null;
    const m = measure(raw);
    return { theme: themeOf(m), ...m };
  } catch {
    return null;
  }
}
