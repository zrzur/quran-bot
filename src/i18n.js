// Every text a person sees, in the seven Zrzur languages.
// {surah} {reciter} {n} {value} are filled in by t().
import { RECITERS } from "./reciters.js";
import { SURAHS } from "./surahs.js";

export const LANGS = ["en", "ar", "de", "fr", "es", "ru", "zh-Hans"];

const M = {
  status: {
    en: "Quran: {surah}, {reciter}",
    ar: "القرآن الكريم: سورة {surah}، {reciter}",
    de: "Koran: {surah}, {reciter}",
    fr: "Coran : {surah}, {reciter}",
    es: "Corán: {surah}, {reciter}",
    ru: "Коран: {surah}, {reciter}",
    "zh-Hans": "古兰经：{surah}，{reciter}",
  },
  now: {
    en: "Now playing: surah {surah} ({n}/114), recited by {reciter}. Volume {value}%.",
    ar: "يُتلى الآن: سورة {surah} ({n}/114) بصوت {reciter}. مستوى الصوت {value}٪.",
    de: "Läuft gerade: Sure {surah} ({n}/114), rezitiert von {reciter}. Lautstärke {value} %.",
    fr: "En cours : sourate {surah} ({n}/114), récitée par {reciter}. Volume {value} %.",
    es: "Ahora suena: sura {surah} ({n}/114), recitada por {reciter}. Volumen {value} %.",
    ru: "Сейчас звучит: сура {surah} ({n}/114), читает {reciter}. Громкость {value}%.",
    "zh-Hans": "正在播放：{surah}章（{n}/114），诵读者 {reciter}。音量 {value}%。",
  },
  stopped: {
    en: "The recitation is stopped.",
    ar: "التلاوة متوقفة.",
    de: "Die Rezitation ist angehalten.",
    fr: "La récitation est arrêtée.",
    es: "La recitación está detenida.",
    ru: "Чтение остановлено.",
    "zh-Hans": "诵读已停止。",
  },
  started: {
    en: "Started. The bot is joining the voice channel.",
    ar: "بدأ التشغيل. البوت يدخل الروم الصوتي الآن.",
    de: "Gestartet. Der Bot betritt den Sprachkanal.",
    fr: "Démarré. Le bot rejoint le salon vocal.",
    es: "Iniciado. El bot entra en el canal de voz.",
    ru: "Запущено. Бот заходит в голосовой канал.",
    "zh-Hans": "已开始。机器人正在加入语音频道。",
  },
  stoppedNow: {
    en: "Stopped. The bot left the voice channel.",
    ar: "توقف التشغيل وخرج البوت من الروم الصوتي.",
    de: "Angehalten. Der Bot hat den Sprachkanal verlassen.",
    fr: "Arrêté. Le bot a quitté le salon vocal.",
    es: "Detenido. El bot salió del canal de voz.",
    ru: "Остановлено. Бот вышел из голосового канала.",
    "zh-Hans": "已停止。机器人已离开语音频道。",
  },
  surahSet: {
    en: "Playing surah {surah} now.",
    ar: "تُتلى سورة {surah} الآن.",
    de: "Jetzt läuft Sure {surah}.",
    fr: "Lecture de la sourate {surah}.",
    es: "Suena ahora la sura {surah}.",
    ru: "Теперь звучит сура {surah}.",
    "zh-Hans": "现在播放 {surah}章。",
  },
  reciterSet: {
    en: "Reciter: {reciter}. It changes from the current surah.",
    ar: "القارئ: {reciter}. يبدأ من السورة الحالية.",
    de: "Rezitator: {reciter}. Gilt ab der aktuellen Sure.",
    fr: "Récitateur : {reciter}. Effectif dès la sourate en cours.",
    es: "Recitador: {reciter}. Cambia desde la sura actual.",
    ru: "Чтец: {reciter}. С текущей суры.",
    "zh-Hans": "诵读者：{reciter}。从当前章节开始生效。",
  },
  rotate: {
    en: "several reciters in turn",
    ar: "عدة قرّاء بالتناوب",
    de: "mehrere Rezitatoren im Wechsel",
    fr: "plusieurs récitateurs à tour de rôle",
    es: "varios recitadores por turnos",
    ru: "несколько чтецов по очереди",
    "zh-Hans": "多位诵读者轮流",
  },
  volumeSet: {
    en: "Volume: {value}%.",
    ar: "مستوى الصوت: {value}٪.",
    de: "Lautstärke: {value} %.",
    fr: "Volume : {value} %.",
    es: "Volumen: {value} %.",
    ru: "Громкость: {value}%.",
    "zh-Hans": "音量：{value}%。",
  },
  loopOn: {
    en: "Around the clock: on. After surah An-Nas it starts again from Al-Fatihah.",
    ar: "التشغيل المستمر مفعّل: بعد سورة الناس تبدأ الختمة من جديد بالفاتحة.",
    de: "Rund um die Uhr: an. Nach Sure An-Nas beginnt es wieder mit Al-Fatihah.",
    fr: "En continu : activé. Après la sourate An-Nas, on reprend à Al-Fatihah.",
    es: "Sin parar: activado. Tras la sura An-Nas vuelve a empezar por Al-Fatihah.",
    ru: "Круглосуточно: вкл. После суры Ан-Нас всё начинается снова с Аль-Фатихи.",
    "zh-Hans": "全天候播放：开启。在人类章之后从开端章重新开始。",
  },
  loopOff: {
    en: "Around the clock: off. The bot stops after surah An-Nas.",
    ar: "التشغيل المستمر متوقف: يتوقف البوت بعد سورة الناس.",
    de: "Rund um die Uhr: aus. Der Bot hält nach Sure An-Nas an.",
    fr: "En continu : désactivé. Le bot s'arrête après la sourate An-Nas.",
    es: "Sin parar: desactivado. El bot se detiene tras la sura An-Nas.",
    ru: "Круглосуточно: выкл. Бот остановится после суры Ан-Нас.",
    "zh-Hans": "全天候播放：关闭。机器人在人类章之后停止。",
  },
  notAllowed: {
    en: "Only members who can manage channels can control the Quran bot.",
    ar: "التحكم بالبوت للمشرفين فقط (من لديهم صلاحية إدارة الرومات).",
    de: "Nur Mitglieder, die Kanäle verwalten dürfen, können den Bot steuern.",
    fr: "Seuls les membres qui peuvent gérer les salons contrôlent ce bot.",
    es: "Solo los miembros que pueden gestionar canales controlan este bot.",
    ru: "Управлять ботом могут только участники с правом управлять каналами.",
    "zh-Hans": "只有可以管理频道的成员才能控制此机器人。",
  },
  wrongServer: {
    en: "This bot plays in another server.",
    ar: "هذا البوت يعمل في سيرفر آخر.",
    de: "Dieser Bot spielt in einem anderen Server.",
    fr: "Ce bot joue dans un autre serveur.",
    es: "Este bot suena en otro servidor.",
    ru: "Этот бот работает на другом сервере.",
    "zh-Hans": "此机器人在另一个服务器中播放。",
  },
};

// Slash command texts (descriptions) in all seven languages.
export const CMD = {
  quran: ["Quran recitation in the voice channel", "تلاوة القرآن الكريم في الروم الصوتي", "Koranrezitation im Sprachkanal", "Récitation du Coran dans le salon vocal", "Recitación del Corán en el canal de voz", "Чтение Корана в голосовом канале", "在语音频道诵读古兰经"],
  start: ["Join the voice channel and recite", "الدخول للروم الصوتي وبدء التلاوة", "Sprachkanal betreten und rezitieren", "Rejoindre le salon vocal et réciter", "Entrar al canal de voz y recitar", "Войти в голосовой канал и читать", "加入语音频道并开始诵读"],
  stop: ["Stop and leave the voice channel", "إيقاف التلاوة والخروج من الروم", "Anhalten und Sprachkanal verlassen", "Arrêter et quitter le salon vocal", "Detener y salir del canal de voz", "Остановить и выйти из канала", "停止并离开语音频道"],
  surah: ["Play a given surah", "تشغيل سورة معيّنة", "Eine bestimmte Sure abspielen", "Lire une sourate précise", "Reproducir una sura concreta", "Включить определённую суру", "播放指定章节"],
  number: ["Surah number, 1 to 114", "رقم السورة من 1 إلى 114", "Nummer der Sure, 1 bis 114", "Numéro de la sourate, 1 à 114", "Número de la sura, del 1 al 114", "Номер суры, от 1 до 114", "章节编号，1 至 114"],
  reciter: ["Choose the reciter", "اختيار القارئ", "Rezitator wählen", "Choisir le récitateur", "Elegir el recitador", "Выбрать чтеца", "选择诵读者"],
  who: ["Reciter", "القارئ", "Rezitator", "Récitateur", "Recitador", "Чтец", "诵读者"],
  next: ["Skip to the next surah", "الانتقال للسورة التالية", "Zur nächsten Sure", "Passer à la sourate suivante", "Pasar a la siguiente sura", "Следующая сура", "跳到下一章"],
  volume: ["Set the volume", "التحكم بمستوى الصوت", "Lautstärke einstellen", "Régler le volume", "Ajustar el volumen", "Настроить громкость", "设置音量"],
  percent: ["Volume in percent, 0 to 100", "مستوى الصوت بالمئة من 0 إلى 100", "Lautstärke in Prozent, 0 bis 100", "Volume en pourcentage, 0 à 100", "Volumen en porcentaje, de 0 a 100", "Громкость в процентах, от 0 до 100", "音量百分比，0 至 100"],
  now: ["Show the current surah and reciter", "عرض السورة والقارئ الحاليين", "Aktuelle Sure und Rezitator zeigen", "Afficher la sourate et le récitateur", "Mostrar la sura y el recitador actuales", "Показать текущую суру и чтеца", "显示当前章节和诵读者"],
  "247": ["Play around the clock (start again after the last surah)", "التشغيل المستمر (إعادة الختمة بعد سورة الناس)", "Rund um die Uhr (nach der letzten Sure von vorn)", "En continu (reprendre après la dernière sourate)", "Sin parar (volver a empezar tras la última sura)", "Круглосуточно (с начала после последней суры)", "全天候播放（最后一章后重新开始）"],
  on: ["On or off", "تفعيل أو إيقاف", "An oder aus", "Activé ou désactivé", "Activado o desactivado", "Вкл. или выкл.", "开启或关闭"],
};

/** Localization map for a CMD entry, keyed the way the API expects */
export function localizations(key) {
  const texts = CMD[key];
  return Object.fromEntries(LANGS.slice(1).map((lang, i) => [lang, texts[i + 1]]));
}

/** "zh-CN" → "zh-Hans", "ar-SY" → "ar", unknown → "en" */
export function pickLang(locale) {
  if (!locale) return "en";
  const l = String(locale).toLowerCase();
  if (l.startsWith("zh")) return "zh-Hans";
  const base = l.split(/[-_]/)[0];
  return LANGS.includes(base) ? base : "en";
}

export function surahName(n, lang) {
  const [ar, latin] = SURAHS[n - 1];
  return lang === "ar" ? ar : latin;
}

export function reciterName(id, lang) {
  if (id === "rotate") return M.rotate[lang] ?? M.rotate.en;
  const r = RECITERS[id];
  return lang === "ar" ? r.ar : r.latin;
}

export function t(key, lang, vars = {}) {
  const text = M[key][lang] ?? M[key].en;
  return text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
