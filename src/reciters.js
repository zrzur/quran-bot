// Reciters the bot can play. Every one has all 114 surahs, Hafs 'an 'Asim, murattal,
// served by mp3quran.net as <base>/001.mp3 … <base>/114.mp3.
// Names: Arabic, then a Latin form used for the other six languages.
export const RECITERS = {
  alafasy: {
    ar: "مشاري راشد العفاسي",
    latin: "Mishary Rashid Alafasy",
    base: "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/",
  },
  abdulbasit: {
    ar: "عبد الباسط عبد الصمد",
    latin: "Abdul Basit Abdul Samad",
    base: "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/",
  },
  maher: {
    ar: "ماهر المعيقلي",
    latin: "Maher Al-Muaiqly",
    base: "https://cdn.mp3quran.net/audio/maher-muaiqly/r1/",
  },
  sudais: {
    ar: "عبد الرحمن السديس",
    latin: "Abdul Rahman Al-Sudais",
    base: "https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/",
  },
  yasser: {
    ar: "ياسر الدوسري",
    latin: "Yasser Al-Dosari",
    base: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/",
  },
};

/** "rotate": a different reciter for each surah, in this order */
export const RECITER_IDS = Object.keys(RECITERS);

export function surahUrl(reciterId, surah) {
  return RECITERS[reciterId].base + String(surah).padStart(3, "0") + ".mp3";
}

/** Which reciter plays a given surah: the chosen one, or the rotation */
export function reciterFor(choice, surah) {
  if (choice === "rotate") return RECITER_IDS[(surah - 1) % RECITER_IDS.length];
  return RECITERS[choice] ? choice : RECITER_IDS[0];
}
