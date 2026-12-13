import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { render } from "./src/cards.js";
import { t } from "./src/i18n.js";
const O = "E:/zrzur-work/qb-preview/sky/";
const KURSI = "اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ";
const items = (lang) => ["jumuah1", "jumuah2", "jumuah3", "jumuah4", "jumuah5"].map((k) => t(k, lang));
const cards = {
  "ayah-ar": { lang: "ar", main: "فَٱسۡتَغۡفِرُوهُ ثُمَّ تُوبُوٓاْ إِلَيۡهِ ﴿٦١﴾", quran: true, ref: "هود ٦١", foot: "سورة هود" },
  "ayah-en": { lang: "en", main: "أَلَا بِذِكۡرِ ٱللَّهِ تَطۡمَئِنُّ ٱلۡقُلُوبُ ﴿٢٨﴾", quran: true, sub: "Verily, in the remembrance of Allah do hearts find rest.", ref: "Ar-Ra'd 13:28", foot: "Ar-Ra'd" },
  "ayah-zh": { lang: "zh-Hans", main: "فَإِنَّ مَعَ ٱلۡعُسۡرِ يُسۡرًا ﴿٥﴾", quran: true, sub: "与艰难同在的，确是容易。", ref: "Ash-Sharh 94:5", foot: "Ash-Sharh" },
  "dhikr-ar-long": { lang: "ar", main: KURSI, badge: "×3", foot: t("morningTitle", "ar") },
  "dhikr-en": { lang: "en", main: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ", sub: "Glory is to Allah and praise is to Him.", badge: "×100", foot: t("morningTitle", "en") },
  "hour-ru": { lang: "ru", main: "إِنَّ فِي الْجُمُعَةِ لَسَاعَةً لَا يُوَافِقُهَا مُسْلِمٌ يَسْأَلُ اللَّهَ فِيهَا خَيْرًا إِلَّا أَعْطَاهُ إِيَّاهُ", sub: t("hourText", "ru"), ref: "رواه مسلم", foot: t("hourTitle", "ru") },
  "adhan-ar": { kind: "adhan", lang: "ar", kicker: t("adhanKicker", "ar"), prayer: t("Maghrib", "ar"), prayerKey: "Maghrib", time: "16:52", place: "دمشق" },
  "adhan-de": { kind: "adhan", lang: "de", kicker: t("adhanKicker", "de"), prayer: t("Fajr", "de"), prayerKey: "Fajr", time: "05:41", place: "Berlin" },
  "friday-ar": { kind: "list", lang: "ar", title: t("jumuahTitle", "ar"), subtitle: t("jumuahSub", "ar"), items: items("ar"), closing: t("jumuahClosing", "ar") },
  "friday-fr": { kind: "list", lang: "fr", title: t("jumuahTitle", "fr"), subtitle: t("jumuahSub", "fr"), items: items("fr"), closing: t("jumuahClosing", "fr") },
};
for (const [k, c] of Object.entries(cards)) writeFileSync(`${O}${k}.jpg`, render(c));
const keys = Object.keys(cards), CW = 300, CH = 375, GAP = 16, COLS = 5;
const g = createCanvas(GAP + COLS * (CW + GAP), GAP + 2 * (CH + GAP)).getContext("2d");
g.fillStyle = "#313338"; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
for (const [i, k] of keys.entries()) g.drawImage(await loadImage(`${O}${k}.jpg`), GAP + (i % COLS) * (CW + GAP), GAP + Math.floor(i / COLS) * (CH + GAP), CW, CH);
writeFileSync(`${O}sheet.jpg`, g.canvas.toBuffer("image/jpeg", 90));
console.log("ok");
