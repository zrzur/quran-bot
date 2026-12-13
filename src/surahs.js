// Names of the 114 surahs (Arabic, English transliteration), from mp3quran.net API v3.
export const SURAHS = [
  ["الفاتحة", "Al-Fatihah"],
  ["البقرة", "Al-Baqarah"],
  ["آل عمران", "Aal Imran"],
  ["النساء", "An-Nisa'"],
  ["المائدة", "Al-Ma'idah"],
  ["الأنعام", "Al-An'am"],
  ["الأعراف", "Al-A'raf"],
  ["الأنفال", "Al-Anfal"],
  ["التوبة", "At-Taubah"],
  ["يونس", "Yunus"],
  ["هود", "Hood"],
  ["يوسف", "Yusuf"],
  ["الرعد", "Ar-Ra'd"],
  ["إبراهيم", "Ibrahim"],
  ["الحجر", "Al-Hijr"],
  ["النحل", "An-Nahl"],
  ["الإسراء", "Al-Isra"],
  ["الكهف", "Al-Kahf"],
  ["مريم", "Maryam"],
  ["طه", "Ta-Ha"],
  ["الأنبياء", "Al-Anbiya'"],
  ["الحج", "Al-Hajj"],
  ["المؤمنون", "Al-Mu'minun"],
  ["النور", "An-Nur"],
  ["الفرقان", "Al-Furqan"],
  ["الشعراء", "Ash-Shu'ara'"],
  ["النمل", "An-Naml"],
  ["القصص", "Al-Qasas"],
  ["العنكبوت", "Al-'Ankabut"],
  ["الروم", "Ar-Room"],
  ["لقمان", "Luqman"],
  ["السجدة", "As-Sajdah"],
  ["الأحزاب", "Al-Ahzab"],
  ["سبأ", "Saba'"],
  ["فاطر", "Fatir"],
  ["يس", "Ya-Sin"],
  ["الصافات", "As-Saffat"],
  ["ص", "Sad"],
  ["الزمر", "Az-Zumar"],
  ["غافر", "Ghafir"],
  ["فصلت", "Fussilat"],
  ["الشورى", "Ash-Shura"],
  ["الزخرف", "Az-Zukhruf"],
  ["الدّخان", "Ad-Dukhan"],
  ["الجاثية", "Al-Jathiya"],
  ["الأحقاف", "Al-Ahqaf"],
  ["محمد", "Muhammad"],
  ["الفتح", "Al-Fath"],
  ["الحجرات", "Al-Hujurat"],
  ["ق", "Qaf"],
  ["الذاريات", "Az-Zariyat"],
  ["الطور", "At-Tur"],
  ["النجم", "An-Najm"],
  ["القمر", "Al-Qamar"],
  ["الرحمن", "Ar-Rahman"],
  ["الواقعة", "Al-Waqi'ah"],
  ["الحديد", "Al-Hadid"],
  ["المجادلة", "Al-Mujadilah"],
  ["الحشر", "Al-Hashr"],
  ["الممتحنة", "Al-Mumtahinah"],
  ["الصف", "As-Saff"],
  ["الجمعة", "Al-Jumu'ah"],
  ["المنافقون", "Al-Munafiqun"],
  ["التغابن", "At-Taghabun"],
  ["الطلاق", "At-Talaq"],
  ["التحريم", "At-Tahrim"],
  ["الملك", "Al-Mulk"],
  ["القلم", "Al-Qalam"],
  ["الحاقة", "Al-Haqqah"],
  ["المعارج", "Al-Ma'arij"],
  ["نوح", "Nooh"],
  ["الجن", "Al-Jinn"],
  ["المزمل", "Al-Muzzammil"],
  ["المدثر", "Al-Muddaththir"],
  ["القيامة", "Al-Qiyamah"],
  ["الإنسان", "Al-Insan"],
  ["المرسلات", "Al-Mursalat"],
  ["النبأ", "An-Naba'"],
  ["النازعات", "An-Nazi'at"],
  ["عبس", "Abasa"],
  ["التكوير", "At-Takwir"],
  ["الإنفطار", "Al-Infitar"],
  ["المطففين", "Al-Mutaffifin"],
  ["الإنشقاق", "Al-Inshiqaq"],
  ["البروج", "Al-Buruj"],
  ["الطارق", "At-Tariq"],
  ["الأعلى", "Al-A'la"],
  ["الغاشية", "Al-Ghashiyah"],
  ["الفجر", "Al-Fajr"],
  ["البلد", "Al-Balad"],
  ["الشمس", "Ash-Shams"],
  ["الليل", "Al-Lail"],
  ["الضحى", "Ad-Duha"],
  ["الشرح", "Ash-Sharh"],
  ["التين", "At-Tin"],
  ["العلق", "Al-'Alaq"],
  ["القدر", "Al-Qadr"],
  ["البينة", "Al-Baiyinah"],
  ["الزلزلة", "Az-Zalzalah"],
  ["العاديات", "Al-'Adiyat"],
  ["القارعة", "Al-Qari'ah"],
  ["التكاثر", "At-Takathur"],
  ["العصر", "Al-'Asr"],
  ["الهمزة", "Al-Humazah"],
  ["الفيل", "Al-Fil"],
  ["قريش", "Quraish"],
  ["الماعون", "Al-Ma'un"],
  ["الكوثر", "Al-Kauthar"],
  ["الكافرون", "Al-Kafirun"],
  ["النصر", "An-Nasr"],
  ["المسد", "Al-Masad"],
  ["الإخلاص", "Al-Ikhlas"],
  ["الفلق", "Al-Falaq"],
  ["الناس", "An-Nas"],
];

const LOOKALIKE = { a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у", A: "А", C: "С", E: "Е", H: "Н", K: "К", M: "М", O: "О", P: "Р", T: "Т", X: "Х", B: "В" };

/** Names from the catalogue: soft hyphens become hyphens, other invisible marks go, Latin starts upper-case */
export function cleanName(s) {
  return String(s ?? "")
    .replace(/­/g, "-")
    .replace(/[​-‏﻿]/g, "")
    .replace(/\s+/g, " ")
    // some Russian names in the catalogue hide Latin look-alikes (Йa Cин): Cyrillic words get Cyrillic letters
    .replace(/\S*[Ѐ-ӿ]\S*/g, (word) => word.replace(/[aceopxyACEHKMOPTXB]/g, (c) => LOOKALIKE[c]))
    .replace(/(\S)\(/g, "$1 (")
    .trim()
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}
/** Some translated names in the catalogue are keyword lists, not names: those are left out */
export const looksLikeName = (s) => s && s.length <= 80 && (s.match(/,/g) ?? []).length < 3;

// Surah names in the other languages (mp3quran.net /suwar), filled at start-up: lang → [114]
const LOCAL = {};
export function setSurahNames(lang, names) {
  if (Array.isArray(names) && names.length === 114) LOCAL[lang] = names.map(cleanName);
}
/** The surah's name in a language: Arabic, the loaded local name, or the Latin transliteration */
export function localSurahName(n, lang) {
  const [ar, latin] = SURAHS[n - 1];
  if (lang === "ar") return ar;
  return LOCAL[lang]?.[n - 1] || latin;
}
/** Every known name of a surah, for search */
export function allSurahNames(n) {
  return [...SURAHS[n - 1], ...Object.values(LOCAL).map((names) => names[n - 1])].filter(Boolean);
}
