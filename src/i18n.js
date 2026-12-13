// Every text a person sees, in the seven Zrzur languages.
// Each entry: [en, ar, de, fr, es, ru, zh-Hans]. {name} parts are filled in by t().
import { SURAHS, localSurahName } from "./surahs.js";
import { RECITERS, reciterLabel } from "./reciters.js";

export const LANGS = ["en", "ar", "de", "fr", "es", "ru", "zh-Hans"];

const M = {
  // ---- general --------------------------------------------------------------------------
  notAllowed: ["Only members who can manage channels can do this.", "هذا الأمر للمشرفين فقط (من لديهم صلاحية إدارة الرومات).", "Nur Mitglieder, die Kanäle verwalten dürfen, können das.", "Seuls les membres qui peuvent gérer les salons peuvent faire cela.", "Solo los miembros que pueden gestionar canales pueden hacerlo.", "Это могут только участники с правом управлять каналами.", "只有可以管理频道的成员才能这样做。"],
  needServer: ["Use this in a server.", "استخدم هذا الأمر داخل سيرفر.", "Nutze das in einem Server.", "Utilisez ceci dans un serveur.", "Usa esto en un servidor.", "Используйте это на сервере.", "请在服务器中使用。"],
  notReady: ["The Quran is still loading. Try again in a minute.", "ما زال المصحف قيد التحميل. حاول بعد دقيقة.", "Der Koran wird noch geladen. Versuch es in einer Minute erneut.", "Le Coran est en cours de chargement. Réessayez dans une minute.", "El Corán aún se está cargando. Inténtalo en un minuto.", "Коран ещё загружается. Попробуйте через минуту.", "古兰经仍在加载中，请一分钟后再试。"],
  failed: ["Something went wrong. Try again.", "حدث خطأ. حاول مرة أخرى.", "Etwas ist schiefgelaufen. Versuch es erneut.", "Un problème est survenu. Réessayez.", "Algo salió mal. Inténtalo de nuevo.", "Что-то пошло не так. Попробуйте ещё раз.", "出了点问题，请重试。"],
  page: ["Page {n} of {total}", "صفحة {n} من {total}", "Seite {n} von {total}", "Page {n} sur {total}", "Página {n} de {total}", "Страница {n} из {total}", "第 {n} 页，共 {total} 页"],
  prev: ["Previous", "السابق", "Zurück", "Précédent", "Anterior", "Назад", "上一个"],
  next: ["Next", "التالي", "Weiter", "Suivant", "Siguiente", "Далее", "下一个"],
  first: ["First", "الأول", "Erste", "Premier", "Primero", "Первая", "第一页"],
  last: ["Last", "الأخير", "Letzte", "Dernier", "Último", "Последняя", "最后一页"],
  englishTranslation: ["English translation", "الترجمة الإنجليزية", "Englische Übersetzung", "Traduction anglaise", "Traducción al inglés", "Перевод на английский", "英文翻译"],

  // ---- voice ----------------------------------------------------------------------------
  status: ["Quran: {surah}, {reciter}", "القرآن الكريم: سورة {surah}، {reciter}", "Koran: {surah}, {reciter}", "Coran : {surah}, {reciter}", "Corán: {surah}, {reciter}", "Коран: {surah}, {reciter}", "古兰经：{surah}，{reciter}"],
  statusMany: ["Quran in {n} voice rooms · /help", "القرآن الكريم في {n} رومات صوتية · ‎/help", "Koran in {n} Sprachkanälen · /help", "Coran dans {n} salons vocaux · /help", "Corán en {n} canales de voz · /help", "Коран в голосовых каналах: {n} · /help", "古兰经正在 {n} 个语音频道播放 · /help"],
  statusIdle: ["Quran bot · /help", "بوت القرآن الكريم · ‎/help", "Koran-Bot · /help", "Bot Coran · /help", "Bot del Corán · /help", "Бот Корана · /help", "古兰经机器人 · /help"],
  now: ["Now playing: surah {surah} ({n}/114), recited by {reciter}. Volume {value}%.", "يُتلى الآن: سورة {surah} ({n}/114) بصوت {reciter}. مستوى الصوت {value}٪.", "Läuft gerade: Sure {surah} ({n}/114), rezitiert von {reciter}. Lautstärke {value} %.", "En cours : sourate {surah} ({n}/114), récitée par {reciter}. Volume {value} %.", "Ahora suena: sura {surah} ({n}/114), recitada por {reciter}. Volumen {value} %.", "Сейчас звучит: сура {surah} ({n}/114), читает {reciter}. Громкость {value}%.", "正在播放：{surah}章（{n}/114），诵读者 {reciter}。音量 {value}%。"],
  nowRadio: ["Now playing the live radio {radio}. Volume {value}%.", "يُبث الآن: إذاعة {radio}. مستوى الصوت {value}٪.", "Läuft gerade: Live-Radio {radio}. Lautstärke {value} %.", "En cours : la radio en direct {radio}. Volume {value} %.", "Ahora suena la radio en directo {radio}. Volumen {value} %.", "Сейчас звучит радио {radio}. Громкость {value}%.", "正在播放直播电台 {radio}。音量 {value}%。"],
  stopped: ["The recitation is stopped.", "التلاوة متوقفة.", "Die Rezitation ist angehalten.", "La récitation est arrêtée.", "La recitación está detenida.", "Чтение остановлено.", "诵读已停止。"],
  started: ["Started in {channel}. The bot is joining now.", "بدأت التلاوة في {channel}. البوت يدخل الآن.", "Gestartet in {channel}. Der Bot kommt gleich.", "Démarré dans {channel}. Le bot arrive.", "Iniciado en {channel}. El bot está entrando.", "Запущено в {channel}. Бот заходит.", "已在 {channel} 开始。机器人正在加入。"],
  noVoiceChannel: ["Choose the voice channel once: /quran start channel:", "اختر الروم الصوتي مرة واحدة: ‎/quran start channel:", "Wähle den Sprachkanal einmal: /quran start channel:", "Choisissez le salon vocal une fois : /quran start channel:", "Elige el canal de voz una vez: /quran start channel:", "Выберите голосовой канал один раз: /quran start channel:", "请先选择一次语音频道：/quran start channel:"],
  stoppedNow: ["Stopped. The bot left the voice channel.", "توقف التشغيل وخرج البوت من الروم الصوتي.", "Angehalten. Der Bot hat den Sprachkanal verlassen.", "Arrêté. Le bot a quitté le salon vocal.", "Detenido. El bot salió del canal de voz.", "Остановлено. Бот вышел из голосового канала.", "已停止。机器人已离开语音频道。"],
  surahSet: ["Playing surah {surah} now.", "تُتلى سورة {surah} الآن.", "Jetzt läuft Sure {surah}.", "Lecture de la sourate {surah}.", "Suena ahora la sura {surah}.", "Теперь звучит сура {surah}.", "现在播放 {surah}章。"],
  reciterSet: ["Reciter: {reciter}. It changes from the current surah.", "القارئ: {reciter}. يبدأ من السورة الحالية.", "Rezitator: {reciter}. Gilt ab der aktuellen Sure.", "Récitateur : {reciter}. Effectif dès la sourate en cours.", "Recitador: {reciter}. Cambia desde la sura actual.", "Чтец: {reciter}. С текущей суры.", "诵读者：{reciter}。从当前章节开始生效。"],
  unknownReciter: ["Pick a reciter from the list.", "اختر قارئاً من القائمة.", "Wähle einen Rezitator aus der Liste.", "Choisissez un récitateur dans la liste.", "Elige un recitador de la lista.", "Выберите чтеца из списка.", "请从列表中选择诵读者。"],
  radioSet: ["Live radio: {radio}.", "الإذاعة المباشرة: {radio}.", "Live-Radio: {radio}.", "Radio en direct : {radio}.", "Radio en directo: {radio}.", "Радио: {radio}.", "直播电台：{radio}。"],
  unknownRadio: ["Pick a station from the list.", "اختر إذاعة من القائمة.", "Wähle einen Sender aus der Liste.", "Choisissez une station dans la liste.", "Elige una emisora de la lista.", "Выберите станцию из списка.", "请从列表中选择电台。"],
  rotate: ["several reciters in turn", "عدة قرّاء بالتناوب", "mehrere Rezitatoren im Wechsel", "plusieurs récitateurs à tour de rôle", "varios recitadores por turnos", "несколько чтецов по очереди", "多位诵读者轮流"],
  volumeSet: ["Volume: {value}%.", "مستوى الصوت: {value}٪.", "Lautstärke: {value} %.", "Volume : {value} %.", "Volumen: {value} %.", "Громкость: {value}%.", "音量：{value}%。"],
  loopOn: ["Around the clock: on. After surah An-Nas it starts again from Al-Fatihah.", "التشغيل المستمر مفعّل: بعد سورة الناس تبدأ الختمة من جديد بالفاتحة.", "Rund um die Uhr: an. Nach Sure An-Nas beginnt es wieder mit Al-Fatihah.", "En continu : activé. Après la sourate An-Nas, on reprend à Al-Fatihah.", "Sin parar: activado. Tras la sura An-Nas vuelve a empezar por Al-Fatihah.", "Круглосуточно: вкл. После суры Ан-Нас всё начинается снова с Аль-Фатихи.", "全天候播放：开启。在人类章之后从开端章重新开始。"],
  loopOff: ["Around the clock: off. The bot stops after surah An-Nas.", "التشغيل المستمر متوقف: يتوقف البوت بعد سورة الناس.", "Rund um die Uhr: aus. Der Bot hält nach Sure An-Nas an.", "En continu : désactivé. Le bot s'arrête après la sourate An-Nas.", "Sin parar: desactivado. El bot se detiene tras la sura An-Nas.", "Круглосуточно: выкл. Бот остановится после суры Ан-Нас.", "全天候播放：关闭。机器人在人类章之后停止。"],

  // ---- ayah, tafsir, search ---------------------------------------------------------------
  ayahTitle: ["Surah {surah} · ayah {ayah}", "سورة {surah} · الآية {ayah}", "Sure {surah} · Vers {ayah}", "Sourate {surah} · verset {ayah}", "Sura {surah} · aleya {ayah}", "Сура {surah} · аят {ayah}", "{surah}章 · 第 {ayah} 节"],
  place: ["Juz {juz} · page {page}", "الجزء {juz} · الصفحة {page}", "Teil {juz} · Seite {page}", "Juz {juz} · page {page}", "Yuz {juz} · página {page}", "Джуз {juz} · страница {page}", "第 {juz} 卷 · 第 {page} 页"],
  sajda: ["Ayah of prostration", "آية سجدة", "Vers der Niederwerfung", "Verset de prosternation", "Aleya de postración", "Аят земного поклона", "叩头节"],
  translation: ["Translation: {name}", "الترجمة: {name}", "Übersetzung: {name}", "Traduction : {name}", "Traducción: {name}", "Перевод: {name}", "译本：{name}"],
  tafsirTitle: ["Tafsir al-Muyassar (Arabic)", "التفسير الميسر", "Tafsir al-Muyassar (Arabisch)", "Tafsir al-Muyassar (arabe)", "Tafsir al-Muyassar (árabe)", "Тафсир аль-Муяссар (на арабском)", "简明经注（阿拉伯语）"],
  tafsirBtn: ["Tafsir", "التفسير", "Tafsir", "Tafsir", "Tafsir", "Тафсир", "经注"],
  listenBtn: ["Listen", "استمع", "Anhören", "Écouter", "Escuchar", "Слушать", "收听"],
  pageBtn: ["Mushaf page", "صفحة المصحف", "Mushaf-Seite", "Page du mushaf", "Página del mushaf", "Страница мусхафа", "经页"],
  noAyah: ["There is no such ayah. Surah {surah} has {count} ayahs.", "لا توجد هذه الآية. سورة {surah} فيها {count} آية.", "Diesen Vers gibt es nicht. Sure {surah} hat {count} Verse.", "Ce verset n'existe pas. La sourate {surah} compte {count} versets.", "Esa aleya no existe. La sura {surah} tiene {count} aleyas.", "Такого аята нет. В суре {surah} {count} аятов.", "没有这一节。{surah}章共有 {count} 节。"],
  searchNone: ["Nothing found for “{q}”.", "لا توجد نتائج لـ «{q}».", "Nichts gefunden für „{q}“.", "Aucun résultat pour « {q} ».", "Nada encontrado para «{q}».", "По запросу «{q}» ничего не найдено.", "未找到“{q}”。"],
  searchTitle: ["{total} ayahs contain “{q}”", "{total} آية فيها «{q}»", "{total} Verse enthalten „{q}“", "{total} versets contiennent « {q} »", "{total} aleyas contienen «{q}»", "Аятов с «{q}»: {total}", "{total} 节包含“{q}”"],
  searchMore: ["The first {n} are shown. Make the search longer to narrow it.", "تظهر أول {n} نتيجة. أضف كلمات لتضييق البحث.", "Die ersten {n} werden gezeigt. Such genauer, um weniger zu finden.", "Les {n} premiers sont affichés. Précisez la recherche.", "Se muestran las {n} primeras. Precisa la búsqueda.", "Показаны первые {n}. Уточните запрос.", "仅显示前 {n} 条。请输入更多字词缩小范围。"],

  // ---- mushaf ---------------------------------------------------------------------------
  mushafTitle: ["The Madinah Mushaf · page {page} of 604", "مصحف المدينة · صفحة {page} من 604", "Mushaf von Medina · Seite {page} von 604", "Mushaf de Médine · page {page} sur 604", "Mushaf de Medina · página {page} de 604", "Мединский мусхаф · страница {page} из 604", "麦地那版古兰经 · 第 {page} 页，共 604 页"],
  onPage: ["On this page: {list}", "في هذه الصفحة: {list}", "Auf dieser Seite: {list}", "Sur cette page : {list}", "En esta página: {list}", "На странице: {list}", "本页：{list}"],
  gotoBtn: ["Go to page", "انتقل إلى صفحة", "Zu Seite", "Aller à la page", "Ir a la página", "Перейти к странице", "跳到页"],
  gotoTitle: ["Go to a page of the mushaf", "الانتقال إلى صفحة في المصحف", "Zu einer Seite des Mushaf", "Aller à une page du mushaf", "Ir a una página del mushaf", "Перейти к странице мусхафа", "跳到经页"],
  gotoLabel: ["Page (1–604) or surah:ayah, e.g. 36 or 2:255", "رقم الصفحة (1–604) أو سورة:آية مثل 36 أو 2:255", "Seite (1–604) oder Sure:Vers, z. B. 36 oder 2:255", "Page (1–604) ou sourate:verset, ex. 36 ou 2:255", "Página (1–604) o sura:aleya, p. ej. 36 o 2:255", "Страница (1–604) или сура:аят, напр. 36 или 2:255", "页码（1–604）或 章:节，如 36 或 2:255"],

  // ---- azkar and duas ---------------------------------------------------------------------
  azkarTitle: ["{chapter}", "{chapter}", "{chapter}", "{chapter}", "{chapter}", "{chapter}", "{chapter}"],
  repeat: ["Say it {n} times", "التكرار: {n} مرة", "{n}-mal sagen", "À dire {n} fois", "Decirlo {n} veces", "Повторить {n} раз", "念 {n} 遍"],
  repeatOnce: ["Say it once", "مرة واحدة", "Einmal sagen", "À dire une fois", "Decirlo una vez", "Произнести один раз", "念 1 遍"],
  source: ["From Hisn al-Muslim", "من كتاب حصن المسلم", "Aus Hisn al-Muslim", "Tiré de Hisn al-Muslim", "De Hisn al-Muslim", "Из «Хисн аль-Муслим»", "出自《穆斯林堡垒》"],
  unknownChapter: ["Pick a chapter from the list.", "اختر باباً من القائمة.", "Wähle ein Kapitel aus der Liste.", "Choisissez un chapitre dans la liste.", "Elige un capítulo de la lista.", "Выберите главу из списка.", "请从列表中选择章节。"],
  duasTitle: ["Duas from the Quran", "أدعية من القرآن الكريم", "Bittgebete aus dem Koran", "Invocations du Coran", "Súplicas del Corán", "Мольбы из Корана", "古兰经中的祈祷"],
  morningTitle: ["Morning remembrance", "أذكار الصباح", "Morgendliches Gedenken", "Invocations du matin", "Recuerdo de la mañana", "Утренние поминания", "早晨的记念"],
  eveningTitle: ["Evening remembrance", "أذكار المساء", "Abendliches Gedenken", "Invocations du soir", "Recuerdo de la tarde", "Вечерние поминания", "傍晚的记念"],
  readAll: ["Read them all", "اقرأها كاملة", "Alle lesen", "Tout lire", "Leerlos todos", "Читать все", "阅读全部"],
  dhikrTitle: ["Remember Allah", "ذكر", "Gedenke Allahs", "Souviens-toi d'Allah", "Recuerda a Allah", "Поминай Аллаха", "记念真主"],
  duaTitle: ["Dua", "دعاء", "Bittgebet", "Invocation", "Súplica", "Мольба", "祈祷"],
  ayahOfTime: ["An ayah to reflect on", "آية للتدبر", "Ein Vers zum Nachdenken", "Un verset à méditer", "Una aleya para reflexionar", "Аят для размышления", "值得思考的经文"],

  // ---- prayer and hijri -------------------------------------------------------------------
  Fajr: ["Fajr", "الفجر", "Fadschr", "Fajr", "Fajr", "Фаджр", "晨礼"],
  Sunrise: ["Sunrise", "الشروق", "Sonnenaufgang", "Lever du soleil", "Salida del sol", "Восход", "日出"],
  Dhuhr: ["Dhuhr", "الظهر", "Dhuhr", "Dhuhr", "Dhuhr", "Зухр", "晌礼"],
  Asr: ["Asr", "العصر", "Asr", "Asr", "Asr", "Аср", "晡礼"],
  Maghrib: ["Maghrib", "المغرب", "Maghrib", "Maghrib", "Magrib", "Магриб", "昏礼"],
  Isha: ["Isha", "العشاء", "Ischa", "Isha", "Isha", "Иша", "宵礼"],
  prayerTitle: ["Prayer times · {city}", "مواقيت الصلاة · {city}", "Gebetszeiten · {city}", "Horaires de prière · {city}", "Horarios de oración · {city}", "Время намаза · {city}", "礼拜时间 · {city}"],
  nextPrayer: ["Next: {prayer} in {h} h {m} min", "الصلاة القادمة: {prayer} بعد {h} ساعة و{m} دقيقة", "Als Nächstes: {prayer} in {h} Std. {m} Min.", "Prochaine : {prayer} dans {h} h {m} min", "Siguiente: {prayer} en {h} h {m} min", "Следующий: {prayer} через {h} ч {m} мин", "下一次：{prayer}，还有 {h} 小时 {m} 分钟"],
  methodLine: ["Method: {method} · time zone {zone}", "طريقة الحساب: {method} · المنطقة الزمنية {zone}", "Methode: {method} · Zeitzone {zone}", "Méthode : {method} · fuseau {zone}", "Método: {method} · zona horaria {zone}", "Метод: {method} · часовой пояс {zone}", "计算方法：{method} · 时区 {zone}"],
  cityNotFound: ["No prayer times found for “{city}”. Check the city and country.", "لم أجد مواقيت لـ «{city}». تأكد من اسم المدينة والدولة.", "Keine Gebetszeiten für „{city}“ gefunden. Prüfe Stadt und Land.", "Aucun horaire trouvé pour « {city} ». Vérifiez la ville et le pays.", "No hay horarios para «{city}». Revisa la ciudad y el país.", "Для «{city}» время намаза не найдено. Проверьте город и страну.", "未找到“{city}”的礼拜时间。请检查城市和国家。"],
  adhanNow: ["It is time for the {prayer} prayer in {city}.", "حان الآن موعد أذان {prayer} بتوقيت {city}.", "Es ist Zeit für das {prayer}-Gebet in {city}.", "C'est l'heure de la prière de {prayer} à {city}.", "Es la hora de la oración de {prayer} en {city}.", "Наступило время намаза {prayer} в {city}.", "{city} 的{prayer}时间到了。"],
  adhanSoon: ["{prayer} prayer in {city} in {m} minutes.", "بقي {m} دقيقة على أذان {prayer} بتوقيت {city}.", "{prayer}-Gebet in {city} in {m} Minuten.", "Prière de {prayer} à {city} dans {m} minutes.", "Oración de {prayer} en {city} en {m} minutos.", "Намаз {prayer} в {city} через {m} мин.", "{city} 的{prayer}还有 {m} 分钟。"],
  hijriTitle: ["Today's Hijri date", "التاريخ الهجري اليوم", "Heutiges Hidschra-Datum", "Date hégirienne du jour", "Fecha de la Hégira de hoy", "Дата по хиджре", "今天的伊斯兰历日期"],
  hijriNote: ["Umm al-Qura calendar. The local start of a month can differ by a day.", "حسب تقويم أم القرى، وقد يختلف بداية الشهر محلياً بيوم.", "Umm-al-Qura-Kalender. Der örtliche Monatsbeginn kann um einen Tag abweichen.", "Calendrier Umm al-Qura. Le début local du mois peut varier d'un jour.", "Calendario Umm al-Qura. El inicio local del mes puede variar un día.", "Календарь Умм аль-Кура. Местное начало месяца может отличаться на день.", "乌姆古拉历。各地月初可能相差一天。"],

  // ---- names, tasbih ------------------------------------------------------------------------
  namesTitle: ["The Most Beautiful Names of Allah", "أسماء الله الحسنى", "Die schönsten Namen Allahs", "Les plus beaux noms d'Allah", "Los nombres más bellos de Allah", "Прекрасные имена Аллаха", "真主的尊名"],
  tasbihTitle: ["Tasbih", "المسبحة", "Tasbih", "Tasbih", "Tasbih", "Тасбих", "赞念计数"],
  tasbihCount: ["{dhikr}\n\nCount: **{n}** · goal {goal}", "{dhikr}\n\nالعدد: **{n}** · الهدف {goal}", "{dhikr}\n\nAnzahl: **{n}** · Ziel {goal}", "{dhikr}\n\nCompte : **{n}** · objectif {goal}", "{dhikr}\n\nCuenta: **{n}** · meta {goal}", "{dhikr}\n\nСчёт: **{n}** · цель {goal}", "{dhikr}\n\n计数：**{n}** · 目标 {goal}"],
  tasbihDone: ["Goal reached. May Allah accept it from you.", "اكتمل العدد. تقبّل الله منك.", "Ziel erreicht. Möge Allah es von dir annehmen.", "Objectif atteint. Qu'Allah l'accepte de toi.", "Meta alcanzada. Que Allah te lo acepte.", "Цель достигнута. Да примет Аллах.", "已完成目标。愿真主接受。"],
  reset: ["Reset", "تصفير", "Zurücksetzen", "Remettre à zéro", "Reiniciar", "Сбросить", "重置"],

  // ---- quiz ---------------------------------------------------------------------------------
  quizTitle: ["Quran quiz · question {i} of {n}", "مسابقة القرآن · السؤال {i} من {n}", "Koran-Quiz · Frage {i} von {n}", "Quiz du Coran · question {i} sur {n}", "Concurso del Corán · pregunta {i} de {n}", "Викторина по Корану · вопрос {i} из {n}", "古兰经问答 · 第 {i} 题，共 {n} 题"],
  qWhichSurah: ["Which surah is this ayah from?", "من أي سورة هذه الآية؟", "Aus welcher Sure ist dieser Vers?", "De quelle sourate est ce verset ?", "¿De qué sura es esta aleya?", "Из какой суры этот аят?", "这节经文出自哪一章？"],
  qHowMany: ["How many ayahs does surah {surah} have?", "كم عدد آيات سورة {surah}؟", "Wie viele Verse hat Sure {surah}?", "Combien de versets compte la sourate {surah} ?", "¿Cuántas aleyas tiene la sura {surah}?", "Сколько аятов в суре {surah}?", "{surah}章有多少节？"],
  qRevelation: ["Where was surah {surah} revealed?", "أين نزلت سورة {surah}؟", "Wo wurde Sure {surah} offenbart?", "Où la sourate {surah} a-t-elle été révélée ?", "¿Dónde fue revelada la sura {surah}?", "Где была ниспослана сура {surah}?", "{surah}章在哪里降示？"],
  qOrder: ["Which number is surah {surah} in the mushaf?", "ما ترتيب سورة {surah} في المصحف؟", "Die wievielte Sure im Mushaf ist {surah}?", "Quel est le rang de la sourate {surah} dans le mushaf ?", "¿Qué número tiene la sura {surah} en el mushaf?", "Какой номер у суры {surah} в мусхафе?", "{surah}章在经中排第几？"],
  qComplete: ["Complete the ayah:", "أكمل الآية:", "Vervollständige den Vers:", "Complétez le verset :", "Completa la aleya:", "Продолжите аят:", "补全经文："],
  Meccan: ["Makkah", "مكية", "Mekka", "La Mecque", "La Meca", "Мекка", "麦加"],
  Medinan: ["Madinah", "مدنية", "Medina", "Médine", "Medina", "Медина", "麦地那"],
  quizTime: ["{s} seconds. The first right answer wins a point.", "لديكم {s} ثانية. أول إجابة صحيحة تربح نقطة.", "{s} Sekunden. Die erste richtige Antwort gewinnt einen Punkt.", "{s} secondes. La première bonne réponse gagne un point.", "{s} segundos. La primera respuesta correcta gana un punto.", "{s} секунд. Первый верный ответ получает очко.", "{s} 秒。最先答对的人得一分。"],
  quizRight: ["{user} answered first: **{answer}** (+1)", "{user} أجاب أولاً: **{answer}** (+1)", "{user} hat zuerst richtig geantwortet: **{answer}** (+1)", "{user} a répondu en premier : **{answer}** (+1)", "{user} respondió primero: **{answer}** (+1)", "{user} ответил первым: **{answer}** (+1)", "{user} 最先答对：**{answer}**（+1）"],
  quizNobody: ["Time is up. The answer: **{answer}**", "انتهى الوقت. الإجابة: **{answer}**", "Die Zeit ist um. Die Antwort: **{answer}**", "Temps écoulé. La réponse : **{answer}**", "Se acabó el tiempo. La respuesta: **{answer}**", "Время вышло. Ответ: **{answer}**", "时间到。答案：**{answer}**"],
  quizWrong: ["Not quite. You can't answer this one again.", "إجابة خاطئة. لا يمكنك الإجابة مرة أخرى على هذا السؤال.", "Leider falsch. Für diese Frage hast du keinen Versuch mehr.", "Raté. Vous ne pouvez plus répondre à cette question.", "Incorrecto. Ya no puedes responder a esta pregunta.", "Неверно. На этот вопрос больше нельзя ответить.", "答错了。本题不能再答。"],
  quizAnswered: ["You have already answered this question.", "لقد أجبت عن هذا السؤال.", "Du hast diese Frage schon beantwortet.", "Vous avez déjà répondu à cette question.", "Ya respondiste a esta pregunta.", "Вы уже ответили на этот вопрос.", "你已经回答过这道题。"],
  quizClosed: ["This question is closed.", "انتهى هذا السؤال.", "Diese Frage ist vorbei.", "Cette question est close.", "Esta pregunta está cerrada.", "Этот вопрос закрыт.", "本题已结束。"],
  quizEnd: ["The quiz is over.", "انتهت المسابقة.", "Das Quiz ist vorbei.", "Le quiz est terminé.", "El concurso ha terminado.", "Викторина окончена.", "问答结束。"],
  quizWinners: ["Points in this quiz", "نقاط هذه المسابقة", "Punkte in diesem Quiz", "Points de ce quiz", "Puntos de este concurso", "Очки этой викторины", "本次问答得分"],
  quizNoWinners: ["Nobody scored this time.", "لم يحصل أحد على نقاط هذه المرة.", "Diesmal hat niemand gepunktet.", "Personne n'a marqué cette fois.", "Nadie puntuó esta vez.", "В этот раз очков нет ни у кого.", "这次没有人得分。"],
  quizRunning: ["A quiz is already running in this channel.", "توجد مسابقة جارية في هذا الروم.", "In diesem Kanal läuft schon ein Quiz.", "Un quiz est déjà en cours dans ce salon.", "Ya hay un concurso en este canal.", "В этом канале уже идёт викторина.", "此频道已有问答在进行。"],
  quizStarted: ["The quiz starts now.", "تبدأ المسابقة الآن.", "Das Quiz beginnt jetzt.", "Le quiz commence.", "El concurso empieza ahora.", "Викторина начинается.", "问答现在开始。"],
  quizStopped: ["The quiz was stopped.", "أُوقفت المسابقة.", "Das Quiz wurde beendet.", "Le quiz a été arrêté.", "Se detuvo el concurso.", "Викторина остановлена.", "问答已停止。"],
  noQuiz: ["No quiz is running here.", "لا توجد مسابقة جارية هنا.", "Hier läuft kein Quiz.", "Aucun quiz en cours ici.", "No hay ningún concurso aquí.", "Здесь нет викторины.", "这里没有进行中的问答。"],
  pointsLine: ["{user}: {points} points · rank {rank}", "{user}: {points} نقطة · الترتيب {rank}", "{user}: {points} Punkte · Platz {rank}", "{user} : {points} points · rang {rank}", "{user}: {points} puntos · puesto {rank}", "{user}: {points} очков · место {rank}", "{user}：{points} 分 · 第 {rank} 名"],
  noPoints: ["{user} has no points yet.", "لا توجد نقاط لـ {user} بعد.", "{user} hat noch keine Punkte.", "{user} n'a pas encore de points.", "{user} aún no tiene puntos.", "У {user} пока нет очков.", "{user} 还没有分数。"],
  topTitle: ["Top of the Quran quiz", "المتصدرون في مسابقة القرآن", "Bestenliste des Koran-Quiz", "Classement du quiz du Coran", "Clasificación del concurso", "Лидеры викторины", "古兰经问答排行榜"],
  noTop: ["Nobody has points yet. Start one: /quiz start", "لا أحد لديه نقاط بعد. ابدأ مسابقة: ‎/quiz start", "Noch niemand hat Punkte. Starte eins: /quiz start", "Personne n'a encore de points. Lancez-en un : /quiz start", "Nadie tiene puntos aún. Empieza uno: /quiz start", "Очков пока нет. Начните: /quiz start", "还没有人得分。开始一局：/quiz start"],

  // ---- setup --------------------------------------------------------------------------------
  feat_azkar: ["Azkar", "الأذكار", "Azkar", "Azkar", "Azkar", "Азкары", "记念词"],
  feat_duas: ["Duas", "الأدعية", "Bittgebete", "Invocations", "Súplicas", "Мольбы", "祈祷"],
  feat_ayat: ["Ayahs", "الآيات", "Verse", "Versets", "Aleyas", "Аяты", "经文"],
  feat_adhan: ["Adhan notices", "تنبيهات الأذان", "Gebetsrufe", "Rappels d'adhan", "Avisos del adhan", "Уведомления об азане", "宣礼提醒"],
  feat_voice: ["Quran in voice", "التلاوة الصوتية", "Koran im Sprachkanal", "Coran en vocal", "Corán en voz", "Коран в голосовом", "语音诵读"],
  setupSaved: ["{feature}: on in {channel}, every {every}.", "{feature}: مفعّلة في {channel} كل {every}.", "{feature}: an in {channel}, alle {every}.", "{feature} : activé dans {channel}, toutes les {every}.", "{feature}: activado en {channel}, cada {every}.", "{feature}: включено в {channel}, каждые {every}.", "{feature}：已在 {channel} 开启，每 {every}。"],
  adhanSaved: ["Adhan notices: on in {channel} for {city}. Morning and evening azkar: {me}.", "تنبيهات الأذان: مفعّلة في {channel} بتوقيت {city}. أذكار الصباح والمساء: {me}.", "Gebetsrufe: an in {channel} für {city}. Morgen- und Abend-Azkar: {me}.", "Rappels d'adhan : activés dans {channel} pour {city}. Azkar du matin et du soir : {me}.", "Avisos del adhan: activados en {channel} para {city}. Azkar de mañana y tarde: {me}.", "Азан: включено в {channel} для {city}. Утренние и вечерние азкары: {me}.", "宣礼提醒：已在 {channel} 为 {city} 开启。早晚记念：{me}。"],
  on: ["on", "مفعّلة", "an", "activé", "activado", "вкл.", "开启"],
  off: ["off", "متوقفة", "aus", "désactivé", "desactivado", "выкл.", "关闭"],
  setupOff: ["{feature}: off.", "{feature}: أُوقفت.", "{feature}: aus.", "{feature} : désactivé.", "{feature}: desactivado.", "{feature}: выключено.", "{feature}：已关闭。"],
  setupLang: ["The bot now speaks {lang} in this server: replies, panel, cards and posts.","صار البوت يتكلم {lang} في هذا السيرفر: الردود واللوحة والبطاقات والمنشورات.","Der Bot spricht auf diesem Server jetzt {lang}: Antworten, Panel, Karten und Beiträge.","Le bot parle désormais {lang} sur ce serveur : réponses, panneau, cartes et publications.","El bot ahora habla {lang} en este servidor: respuestas, panel, tarjetas y publicaciones.","Теперь бот говорит на этом сервере на языке: {lang} — ответы, панель, карточки и публикации.","机器人在本服务器现在使用{lang}：回复、面板、卡片和帖子。"],
  setupTitle: ["Quran bot settings", "إعدادات بوت القرآن", "Einstellungen des Koran-Bots", "Réglages du bot Coran", "Ajustes del bot del Corán", "Настройки бота Корана", "古兰经机器人设置"],
  notSet: ["not set", "غير مفعّل", "nicht eingerichtet", "non configuré", "sin configurar", "не настроено", "未设置"],
  langName: ["English", "العربية", "Deutsch", "Français", "Español", "Русский", "简体中文"],
  minutes: ["{n} minutes", "{n} دقيقة", "{n} Minuten", "{n} minutes", "{n} minutos", "{n} мин.", "{n} 分钟"],
  hours: ["{n} hours", "{n} ساعة", "{n} Stunden", "{n} heures", "{n} horas", "{n} ч", "{n} 小时"],
  cantPost: ["The bot can't post in {channel}. Give it View Channel and Send Messages there.", "لا يستطيع البوت النشر في {channel}. امنحه صلاحية رؤية الروم وإرسال الرسائل.", "Der Bot kann in {channel} nicht schreiben. Gib ihm „Kanal ansehen“ und „Nachrichten senden“.", "Le bot ne peut pas publier dans {channel}. Donnez-lui Voir le salon et Envoyer des messages.", "El bot no puede publicar en {channel}. Dale Ver canal y Enviar mensajes.", "Бот не может писать в {channel}. Дайте ему права «Просмотр канала» и «Отправка сообщений».", "机器人无法在 {channel} 发言。请授予“查看频道”和“发送消息”权限。"],

  // ---- live panel and one-command setup ---------------------------------------------------
  panelTitle: ["Holy Quran · live around the clock","القرآن الكريم · بث مباشر على مدار الساعة","Der edle Koran · rund um die Uhr live","Le Saint Coran · en direct jour et nuit","El Sagrado Corán · en directo día y noche","Священный Коран · в эфире круглосуточно","古兰经 · 全天候直播"],
  panelNow: ["Now reciting","يُتلى الآن","Jetzt rezitiert","Récitation en cours","Recitando ahora","Сейчас звучит","正在诵读"],
  panelSurahInfo: ["{ayahs} ayahs · {place} · juz {juz} · surah {n} of 114","{ayahs} آية · {place} · الجزء {juz} · السورة {n} من 114","{ayahs} Verse · {place} · Teil {juz} · Sure {n} von 114","{ayahs} versets · {place} · juz {juz} · sourate {n} sur 114","{ayahs} aleyas · {place} · yuz {juz} · sura {n} de 114","{ayahs} аятов · {place} · джуз {juz} · сура {n} из 114","{ayahs} 节 · {place} · 第 {juz} 卷 · 第 {n} 章，共 114 章"],
  panelReciter: ["Reciter","القارئ","Rezitator","Récitateur","Recitador","Чтец","诵读者"],
  panelRoom: ["Voice room","الروم الصوتي","Sprachraum","Salon vocal","Sala de voz","Голосовая комната","语音频道"],
  panelVolume: ["Volume","مستوى الصوت","Lautstärke","Volume","Volumen","Громкость","音量"],
  panelUpNext: ["Up next","السورة التالية","Danach","Ensuite","A continuación","Далее","下一章"],
  panelSince: ["Began {time}","بدأت {time}","Begonnen {time}","Commencée {time}","Empezó {time}","Началась {time}","开始于 {time}"],
  panelMode: ["Mode","الوضع","Modus","Mode","Modo","Режим","模式"],
  modeKhatma: ["Khatma after khatma, around the clock","ختمة بعد ختمة على مدار الساعة","Khatma um Khatma, rund um die Uhr","Khatma après khatma, jour et nuit","Jatma tras jatma, día y noche","Хатм за хатмом, круглосуточно","全天候循环通读"],
  modeOnce: ["One khatma, then it stops","ختمة واحدة ثم يتوقف","Eine Khatma, dann Schluss","Une khatma, puis arrêt","Una jatma y se detiene","Один хатм, затем остановка","通读一遍后停止"],
  modeRadio: ["Live radio","إذاعة مباشرة","Live-Radio","Radio en direct","Radio en directo","Прямой эфир радио","直播电台"],
  panelFooter: ["This panel updates by itself · /help shows every command","تتحدّث هذه اللوحة تلقائياً · ‎/help لكل الأوامر","Dieses Panel aktualisiert sich selbst · /help zeigt alle Befehle","Ce panneau se met à jour tout seul · /help pour toutes les commandes","Este panel se actualiza solo · /help muestra todos los comandos","Панель обновляется сама · /help — все команды","此面板自动更新 · /help 查看所有命令"],
  panelModsOnly: ["Buttons: moderators","الأزرار: للمشرفين","Knöpfe: Moderation","Boutons : modération","Botones: moderación","Кнопки: модераторы","按钮：仅管理员"],
  panelEveryone: ["Buttons: everyone","الأزرار: للجميع","Knöpfe: alle","Boutons : tout le monde","Botones: todos","Кнопки: все","按钮：所有人"],
  btnStart: ["Start","تشغيل","Start","Lancer","Iniciar","Запустить","开始"],
  btnStop: ["Stop","إيقاف","Stopp","Arrêter","Detener","Стоп","停止"],
  btnQuieter: ["Quieter","خفض الصوت","Leiser","Moins fort","Más bajo","Тише","调小"],
  btnLouder: ["Louder","رفع الصوت","Lauter","Plus fort","Más alto","Громче","调大"],
  btnChooseSurah: ["Choose a surah","اختر سورة","Sure wählen","Choisir une sourate","Elegir sura","Выбрать суру","选择章节"],
  btnReadSurah: ["Read this surah","اقرأ السورة","Diese Sure lesen","Lire cette sourate","Leer esta sura","Читать суру","阅读本章"],
  btnJoin: ["Join the room","ادخل الروم","Raum betreten","Rejoindre le salon","Entrar en la sala","Войти в комнату","进入频道"],
  pickReciter: ["Choose the reciter","اختر القارئ","Rezitator wählen","Choisir le récitateur","Elegir recitador","Выбрать чтеца","选择诵读者"],
  chooseSurahLabel: ["Surah name or number (1–114)","اسم السورة أو رقمها (1–114)","Name oder Nummer der Sure (1–114)","Nom ou numéro de la sourate (1–114)","Nombre o número de la sura (1–114)","Название или номер суры (1–114)","章名或编号（1–114）"],
  unknownSurah: ["No surah has that name or number.","لا توجد سورة بهذا الاسم أو الرقم.","Keine Sure hat diesen Namen oder diese Nummer.","Aucune sourate ne porte ce nom ou ce numéro.","Ninguna sura tiene ese nombre o número.","Нет суры с таким названием или номером.","没有这个名称或编号的章节。"],
  panelPosted: ["The panel is in {channel}. It shows what plays and updates by itself.","اللوحة في {channel}، تعرض ما يُتلى وتتحدّث تلقائياً.","Das Panel ist in {channel}. Es zeigt, was läuft, und aktualisiert sich selbst.","Le panneau est dans {channel}. Il montre ce qui joue et se met à jour seul.","El panel está en {channel}. Muestra lo que suena y se actualiza solo.","Панель в {channel}. Она показывает, что звучит, и обновляется сама.","面板已在 {channel}，显示正在播放的内容并自动更新。"],
  createDone: ["Ready. {text} shows the live panel and {voice} recites the Quran around the clock.","تم. في {text} لوحة البث المباشر، وفي {voice} تلاوة القرآن على مدار الساعة.","Fertig. {text} zeigt das Live-Panel und {voice} rezitiert den Koran rund um die Uhr.","C'est prêt. {text} affiche le panneau et {voice} récite le Coran jour et nuit.","Listo. {text} muestra el panel y {voice} recita el Corán día y noche.","Готово. В {text} — панель, в {voice} — чтение Корана круглосуточно.","完成。{text} 显示直播面板，{voice} 全天候诵读古兰经。"],
  createFailed: ["The bot could not create the rooms. Give it Manage Channels and Manage Permissions, then try again.","لم يستطع البوت إنشاء الرومات. امنحه صلاحيتي إدارة الرومات وإدارة الصلاحيات ثم أعد المحاولة.","Der Bot konnte die Räume nicht anlegen. Gib ihm „Kanäle verwalten“ und „Berechtigungen verwalten“ und versuch es erneut.","Le bot n'a pas pu créer les salons. Donnez-lui Gérer les salons et Gérer les permissions, puis réessayez.","El bot no pudo crear las salas. Dale Gestionar canales y Gestionar permisos y vuelve a intentarlo.","Бот не смог создать комнаты. Дайте ему права «Управление каналами» и «Управление правами» и повторите.","机器人无法创建频道。请授予“管理频道”和“管理权限”后重试。"],
  catName: ["Holy Quran","القرآن الكريم","Der edle Koran","Saint Coran","Sagrado Corán","Священный Коран","古兰经"],
  textName: ["quran-panel","لوحة-القرآن","koran-panel","panneau-coran","panel-coran","панель-корана","古兰经面板"],
  voiceName: ["Quran 24/7","القرآن الكريم 24/7","Koran 24/7","Coran 24/7","Corán 24/7","Коран 24/7","古兰经 24/7"],
  textTopic: ["What the Quran room recites now. Commands: /help","ما يُتلى الآن في روم القرآن. الأوامر: ‎/help","Was im Koran-Raum gerade läuft. Befehle: /help","Ce que récite le salon du Coran. Commandes : /help","Lo que se recita en la sala del Corán. Comandos: /help","Что сейчас звучит в комнате Корана. Команды: /help","古兰经频道正在诵读的内容。命令：/help"],
  feat_panel: ["Panel","اللوحة","Panel","Panneau","Panel","Панель","面板"],

  // ---- help ---------------------------------------------------------------------------------
  helpTitle: ["Quran bot · commands", "بوت القرآن الكريم · الأوامر", "Koran-Bot · Befehle", "Bot Coran · commandes", "Bot del Corán · comandos", "Бот Корана · команды", "古兰经机器人 · 命令"],
  helpVoice: ["Voice", "التلاوة الصوتية", "Sprachkanal", "Vocal", "Voz", "Голосовой канал", "语音"],
  helpRead: ["Read and search", "القراءة والبحث", "Lesen und suchen", "Lire et chercher", "Leer y buscar", "Чтение и поиск", "阅读与搜索"],
  helpRemember: ["Remembrance and prayer", "الأذكار والصلاة", "Gedenken und Gebet", "Rappel et prière", "Recuerdo y oración", "Поминание и намаз", "记念与礼拜"],
  helpPlay: ["Quiz", "المسابقات", "Quiz", "Quiz", "Concurso", "Викторина", "问答"],
  helpSetup: ["Automatic posts (moderators)", "النشر التلقائي (للمشرفين)", "Automatische Beiträge (Moderation)", "Publications automatiques (modération)", "Publicaciones automáticas (moderación)", "Автопубликации (модераторы)", "自动发布（管理员）"],
  helpFooter: ["Quran text and translations: alquran.cloud · recitations: mp3quran.net · azkar: Hisn al-Muslim · prayer times: aladhan.com", "النص والترجمات: alquran.cloud · التلاوات: mp3quran.net · الأذكار: حصن المسلم · المواقيت: aladhan.com", "Text und Übersetzungen: alquran.cloud · Rezitationen: mp3quran.net · Azkar: Hisn al-Muslim · Gebetszeiten: aladhan.com", "Texte et traductions : alquran.cloud · récitations : mp3quran.net · azkar : Hisn al-Muslim · horaires : aladhan.com", "Texto y traducciones: alquran.cloud · recitaciones: mp3quran.net · azkar: Hisn al-Muslim · horarios: aladhan.com", "Текст и переводы: alquran.cloud · чтения: mp3quran.net · азкары: «Хисн аль-Муслим» · время намаза: aladhan.com", "经文与译本：alquran.cloud · 诵读：mp3quran.net · 记念：《穆斯林堡垒》 · 礼拜时间：aladhan.com"],
  // ---- cards, Friday ---------------------------------------------------------------------------
  adhanKicker: ["Time for prayer", "حان الآن موعد أذان", "Zeit zum Gebet", "C'est l'heure de la prière", "Es la hora de la oración", "Наступило время намаза", "礼拜时间到了"],
  nextPrayerSoon: ["Next: {prayer} in {m} min", "الصلاة القادمة: {prayer} بعد {m} دقيقة", "Als Nächstes: {prayer} in {m} Min.", "Prochaine : {prayer} dans {m} min", "Siguiente: {prayer} en {m} min", "Далее: {prayer} через {m} мин", "下一次：{prayer}，{m} 分钟后"],
  morningEveningMore: ["{n} remembrances: open them all with the button.", "{n} ذكراً: افتحها كلها من الزر.", "{n} Gedenkworte: alle über die Schaltfläche öffnen.", "{n} invocations : ouvrez-les toutes avec le bouton.", "{n} recuerdos: ábrelos todos con el botón.", "Поминаний: {n}. Откройте все кнопкой.", "共 {n} 条记念：点击按钮查看全部。"],
  jumuahTitle: ["Friday", "يوم الجمعة", "Freitag", "Vendredi", "Viernes", "Пятница", "主麻日"],
  jumuahSub: ["Sunnahs of Friday", "من سنن يوم الجمعة", "Sunna des Freitags", "Les sunnas du vendredi", "Sunnas del viernes", "Сунны пятницы", "主麻日的圣行"],
  jumuah1: ["Take a full bath (ghusl), wear perfume and your best clothes", "الاغتسال والتطيب ولبس أحسن الثياب", "Die Ganzkörperwaschung (Ghusl), Duft und die besten Kleider", "Faire le ghusl, se parfumer et porter ses plus beaux habits", "Hacer el ghusl, perfumarse y vestir la mejor ropa", "Совершить гусль, надушиться и надеть лучшую одежду", "做大净，洒香水，穿上最好的衣服"],
  jumuah2: ["Go early to the Friday prayer and listen to the sermon in silence", "التبكير إلى صلاة الجمعة والإنصات للخطبة", "Früh zum Freitagsgebet gehen und der Predigt schweigend zuhören", "Se rendre tôt à la prière du vendredi et écouter le sermon en silence", "Ir temprano a la oración del viernes y escuchar el sermón en silencio", "Прийти пораньше на пятничный намаз и молча слушать проповедь", "提早去参加主麻拜，静听演讲"],
  jumuah3: ["Read Surat Al-Kahf", "قراءة سورة الكهف", "Sure Al-Kahf lesen", "Lire la sourate Al-Kahf", "Leer la sura Al-Kahf", "Читать суру «Аль-Кахф»", "诵读山洞章"],
  jumuah4: ["Send many blessings upon the Prophet ﷺ", "الإكثار من الصلاة على النبي ﷺ", "Viel Segen auf den Propheten ﷺ sprechen", "Multiplier les prières sur le Prophète ﷺ", "Pedir muchas bendiciones por el Profeta ﷺ", "Чаще благословлять Пророка ﷺ", "多为先知ﷺ祝福"],
  jumuah5: ["Seek the hour of answered prayer, in the last hour after Asr", "تحرّي ساعة الإجابة آخر ساعة بعد العصر", "Die Stunde der Erhörung suchen, in der letzten Stunde nach Asr", "Rechercher l'heure de l'exaucement, dans la dernière heure après Asr", "Buscar la hora de respuesta, en la última hora después del Asr", "Искать час принятия мольбы в последний час после асра", "寻找应答的时刻：晡礼后的最后一个时辰"],
  jumuahClosing: ["O Allah, send blessings and peace upon our Prophet Muhammad", "اللهم صلِّ وسلم على نبينا محمد", "O Allah, segne unseren Propheten Muhammad und schenke ihm Frieden", "Ô Allah, prie sur notre Prophète Muhammad et accorde-lui la paix", "Oh Allah, bendice a nuestro Profeta Muhammad y concédele la paz", "О Аллах, благослови нашего Пророка Мухаммада и приветствуй его", "主啊，求你赐福安于我们的先知穆罕默德"],
  jumuahSoon: ["The Friday prayer is at {time} in {city}. Go early.", "صلاة الجمعة الساعة {time} بتوقيت {city}. بكّروا إليها.", "Das Freitagsgebet ist um {time} ({city}). Geh früh hin.", "La prière du vendredi est à {time} ({city}). Partez tôt.", "La oración del viernes es a las {time} ({city}). Ve temprano.", "Пятничный намаз в {time} ({city}). Приходите пораньше.", "{city} 的主麻拜在 {time}，请提早前往。"],
  kahfTitle: ["Friday: Surat Al-Kahf", "الجمعة: سورة الكهف", "Freitag: Sure Al-Kahf", "Vendredi : sourate Al-Kahf", "Viernes: sura Al-Kahf", "Пятница: сура «Аль-Кахф»", "主麻日：山洞章"],
  kahfText: ["Read Surat Al-Kahf today: whoever reads it on Friday has a light that shines for him until the next Friday.", "اقرؤوا سورة الكهف اليوم، فمن قرأها يوم الجمعة أضاء له من النور ما بين الجمعتين.", "Lies heute Sure Al-Kahf: Wer sie am Freitag liest, dem leuchtet ein Licht bis zum nächsten Freitag.", "Lisez aujourd'hui la sourate Al-Kahf : celui qui la lit le vendredi est éclairé d'une lumière jusqu'au vendredi suivant.", "Lee hoy la sura Al-Kahf: a quien la lee el viernes le ilumina una luz hasta el viernes siguiente.", "Прочитайте сегодня суру «Аль-Кахф»: тому, кто читает её в пятницу, светит свет до следующей пятницы.", "今天请诵读山洞章：谁在主麻日诵读它，光明将照耀他直到下一个主麻日。"],
  readKahf: ["Read Al-Kahf", "اقرأ الكهف", "Al-Kahf lesen", "Lire Al-Kahf", "Leer Al-Kahf", "Читать «Аль-Кахф»", "阅读山洞章"],
  hourTitle: ["The hour of answered prayer", "ساعة الإجابة", "Die Stunde der Erhörung", "L'heure de l'exaucement", "La hora de respuesta", "Час принятия мольбы", "应答的时刻"],
  hourText: ["The last hour of Friday, after Asr, is the hour in which prayers are hoped to be answered. Make dua.", "آخر ساعة من يوم الجمعة بعد العصر ساعةٌ تُرجى فيها الإجابة، فأكثروا من الدعاء.", "Die letzte Stunde des Freitags nach Asr ist die Stunde, in der man auf Erhörung hofft. Sprich Bittgebete.", "La dernière heure du vendredi, après Asr, est l'heure où l'on espère l'exaucement. Invoquez Allah.", "La última hora del viernes, después del Asr, es la hora en que se espera la respuesta. Suplica.", "Последний час пятницы, после асра, — час, когда надеются на принятие мольбы. Обращайтесь с мольбой.", "主麻日晡礼后的最后一个时辰是有望得到应答的时刻，请多祈祷。"],
  khutbahLive: ["Live: the Friday prayer from Makkah", "مباشر: صلاة الجمعة من مكة المكرمة", "Live: das Freitagsgebet aus Mekka", "En direct : la prière du vendredi depuis La Mecque", "En directo: la oración del viernes desde La Meca", "Прямой эфир: пятничный намаз из Мекки", "直播：来自麦加的主麻拜"],
  khutbahSource: ["Saudi Quran Radio, until the prayer ends; then the recitation goes on where it stopped.", "إذاعة القرآن الكريم السعودية حتى انتهاء الصلاة، ثم تكمل التلاوة من حيث توقفت.", "Saudi-arabisches Koranradio bis zum Ende des Gebets; danach geht die Rezitation dort weiter, wo sie aufhörte.", "Radio du Coran saoudienne jusqu'à la fin de la prière ; puis la récitation reprend là où elle s'était arrêtée.", "Radio del Corán de Arabia Saudí hasta que acabe la oración; luego la recitación sigue donde se quedó.", "Саудовское радио Корана до конца намаза; затем чтение продолжится с того же места.", "沙特古兰经电台直播到礼拜结束，之后诵读从中断处继续。"],
  jumuahSaved: ["Friday posts in {channel} for {city}: Al-Kahf in the morning, the sunnahs an hour before the Friday prayer, the hour of answered prayer before Maghrib. Live Friday prayer from Makkah in the voice room: {khutbah}.", "منشورات الجمعة في {channel} بتوقيت {city}: الكهف صباحاً، وسنن الجمعة قبل الصلاة بساعة، وساعة الإجابة قبل المغرب. بث صلاة الجمعة من مكة في الروم الصوتي: {khutbah}.", "Freitagsbeiträge in {channel} für {city}: morgens Al-Kahf, eine Stunde vor dem Freitagsgebet die Sunna, vor Maghrib die Stunde der Erhörung. Freitagsgebet live aus Mekka im Sprachkanal: {khutbah}.", "Publications du vendredi dans {channel} pour {city} : Al-Kahf le matin, les sunnas une heure avant la prière, l'heure de l'exaucement avant Maghrib. Prière du vendredi en direct de La Mecque dans le salon vocal : {khutbah}.", "Publicaciones del viernes en {channel} para {city}: Al-Kahf por la mañana, las sunnas una hora antes de la oración, la hora de respuesta antes del Magrib. Oración del viernes en directo desde La Meca en el canal de voz: {khutbah}.", "Пятничные посты в {channel} по времени {city}: утром «Аль-Кахф», за час до намаза — сунны, перед магрибом — час принятия мольбы. Пятничный намаз из Мекки в голосовом канале: {khutbah}.", "{city} 时间的主麻日帖子发在 {channel}：早上山洞章，主麻拜前一小时圣行，昏礼前应答的时刻。语音频道直播麦加主麻拜：{khutbah}。"],
  jumuahNeedCity: ["Give a city, or set the adhan city first with /setup adhan.", "اكتب مدينة، أو حدد مدينة الأذان أولاً من ‎/setup adhan.", "Gib eine Stadt an oder lege zuerst mit /setup adhan die Stadt fest.", "Indiquez une ville, ou réglez d'abord la ville avec /setup adhan.", "Indica una ciudad o define primero la ciudad con /setup adhan.", "Укажите город или сначала задайте его в /setup adhan.", "请输入城市，或先用 /setup adhan 设置城市。"],
  jumuahOff: ["Friday posts are off.", "أُوقفت منشورات الجمعة.", "Freitagsbeiträge sind aus.", "Les publications du vendredi sont désactivées.", "Las publicaciones del viernes están desactivadas.", "Пятничные посты выключены.", "主麻日帖子已关闭。"],
  feat_jumuah: ["Friday", "الجمعة", "Freitag", "Vendredi", "Viernes", "Пятница", "主麻日"],

  // ---- Quran videos: the daily one and the ones people send -------------------------------------
  vidToday: ["Quran video for today", "فيديو القرآن لليوم", "Koran-Video für heute", "Vidéo du Coran du jour", "Vídeo del Corán de hoy", "Видео Корана на сегодня", "今日古兰经视频"],
  vidPublish: ["Publish ({where})", "انشر ({where})", "Veröffentlichen ({where})", "Publier ({where})", "Publicar ({where})", "Опубликовать ({where})", "发布（{where}）"],
  vidNoPlatform: ["no platform set yet", "لم تُضبط أي منصة بعد", "noch keine Plattform eingerichtet", "aucune plateforme configurée", "ninguna plataforma configurada", "платформы ещё не настроены", "尚未设置平台"],
  vidAnother: ["Make another", "اصنع غيره", "Ein anderes machen", "En faire un autre", "Hacer otro", "Сделать другое", "再做一个"],
  vidSkip: ["Skip", "تخطَّ", "Überspringen", "Passer", "Omitir", "Пропустить", "跳过"],
  vidApprove: ["Approve and post", "اعتمد وانشر", "Freigeben und posten", "Approuver et publier", "Aprobar y publicar", "Одобрить и опубликовать", "批准并发布"],
  vidReject: ["Reject", "ارفض", "Ablehnen", "Refuser", "Rechazar", "Отклонить", "拒绝"],
  vidOtherAyah: ["Other ayahs", "آيات أخرى", "Andere Verse", "Autres versets", "Otras aleyas", "Другие аяты", "换其他经文"],
  vidReviewersOnly: ["Only the video reviewers can do this.", "هذا لمراجعي الفيديوهات فقط.", "Nur die Video-Prüfer können das.", "Seuls les relecteurs des vidéos peuvent faire cela.", "Solo los revisores de vídeos pueden hacerlo.", "Это могут только проверяющие видео.", "只有视频审核员可以这样做。"],
  vidGone: ["This video is no longer waiting.", "هذا الفيديو لم يعد بانتظار المراجعة.", "Dieses Video wartet nicht mehr.", "Cette vidéo n'est plus en attente.", "Este vídeo ya no está en espera.", "Это видео больше не ждёт проверки.", "该视频已不在等待中。"],
  vidSkipped: ["Skipped by {user}.", "تخطّاه {user}.", "Übersprungen von {user}.", "Passée par {user}.", "Omitido por {user}.", "Пропущено: {user}.", "已由 {user} 跳过。"],
  vidMaking: ["Another one is being made (asked by {user})…", "يُصنع فيديو آخر (بطلب من {user})…", "Ein anderes wird gemacht (auf Wunsch von {user}) …", "Une autre est en préparation (demandée par {user})…", "Se está haciendo otro (pedido por {user})…", "Делается другое (попросил {user})…", "正在制作另一个（{user} 的请求）……"],
  vidPublishing: ["Publishing… ({user})", "جارٍ النشر… ({user})", "Wird veröffentlicht … ({user})", "Publication… ({user})", "Publicando… ({user})", "Публикуется… ({user})", "正在发布……（{user}）"],
  vidPrivate: ["private until TikTok audits the app", "خاص حتى يراجع تيك توك التطبيق", "privat, bis TikTok die App geprüft hat", "privé jusqu'à l'audit de l'app par TikTok", "privado hasta que TikTok revise la app", "приватно, пока TikTok не проверит приложение", "在 TikTok 审核应用前为私密"],
  subGot: ["Thank you, {user}. Your video is being made into a Quran video: the ayahs and a recitation on it, its own sound removed.", "شكراً يا {user}. يُصمَّم فيديوك الآن فيديو قرآنياً: الآيات وتلاوة عليه، ويُحذف صوته الأصلي.", "Danke, {user}. Aus deinem Video wird gerade ein Koran-Video: die Verse und eine Rezitation darauf, ohne seinen eigenen Ton.", "Merci, {user}. Votre vidéo devient une vidéo du Coran : les versets et une récitation dessus, sans son propre son.", "Gracias, {user}. Tu vídeo se está convirtiendo en un vídeo del Corán: las aleyas y una recitación encima, sin su sonido original.", "Спасибо, {user}. Из вашего видео делается видео Корана: аяты и чтение поверх, без его собственного звука.", "谢谢，{user}。正在把你的视频制作成古兰经视频：加上经文和诵读，去掉原声。"],
  subQueued: ["{n} before it in line.", "قبله {n} في الدور.", "{n} davor in der Warteschlange.", "{n} avant elle dans la file.", "{n} antes en la cola.", "Перед ним в очереди: {n}.", "前面还有 {n} 个。"],
  subReady: ["Here is your Quran video. A moderator will look at it, then it is also posted in {channel}.", "هذا فيديوك القرآني. سيراجعه أحد المشرفين، ثم يُنشر أيضاً في {channel}.", "Hier ist dein Koran-Video. Ein Moderator sieht es sich an, dann erscheint es auch in {channel}.", "Voici votre vidéo du Coran. Un modérateur la regarde, puis elle est aussi publiée dans {channel}.", "Aquí tienes tu vídeo del Corán. Un moderador lo revisará y luego se publicará también en {channel}.", "Вот ваше видео Корана. Модератор посмотрит его, затем оно появится и в {channel}.", "这是你的古兰经视频。版主查看后，也会发布在 {channel}。"],
  subApproved: ["Your video was approved and posted in {channel}. May Allah reward you.", "اعتُمد فيديوك ونُشر في {channel}. جزاك الله خيراً.", "Dein Video wurde freigegeben und in {channel} gepostet. Möge Allah dich belohnen.", "Votre vidéo a été approuvée et publiée dans {channel}. Qu'Allah vous récompense.", "Tu vídeo fue aprobado y publicado en {channel}. Que Allah te recompense.", "Ваше видео одобрено и опубликовано в {channel}. Да вознаградит вас Аллах.", "你的视频已获批准并发布在 {channel}。愿真主回赐你。"],
  subRejected: ["A moderator did not approve this video. Nature scenes without people work best.", "لم يعتمد المشرف هذا الفيديو. مشاهد الطبيعة بلا أشخاص هي الأنسب.", "Ein Moderator hat dieses Video nicht freigegeben. Naturszenen ohne Menschen passen am besten.", "Un modérateur n'a pas approuvé cette vidéo. Les paysages sans personnes conviennent le mieux.", "Un moderador no aprobó este vídeo. Los paisajes sin personas funcionan mejor.", "Модератор не одобрил это видео. Лучше всего подходят пейзажи без людей.", "版主未批准此视频。没有人物的自然风景最合适。"],
  subTooBig: ["This file is too large: up to {mb} MB.", "هذا الملف كبير جداً: الحد {mb} ميغابايت.", "Diese Datei ist zu groß: höchstens {mb} MB.", "Ce fichier est trop volumineux : {mb} Mo au plus.", "Este archivo es demasiado grande: hasta {mb} MB.", "Файл слишком большой: не больше {mb} МБ.", "文件太大：最多 {mb} MB。"],
  subBadLength: ["Send a clip between {min} seconds and {max} seconds long.", "أرسل مقطعاً طوله بين {min} و{max} ثانية.", "Schick einen Clip zwischen {min} und {max} Sekunden.", "Envoyez un extrait de {min} à {max} secondes.", "Envía un clip de entre {min} y {max} segundos.", "Пришлите ролик длиной от {min} до {max} секунд.", "请发送 {min} 到 {max} 秒之间的片段。"],
  subLimit: ["You can send {n} videos a day. Try again tomorrow.", "يمكنك إرسال {n} فيديوهات في اليوم. حاول غداً.", "Du kannst {n} Videos am Tag schicken. Versuch es morgen wieder.", "Vous pouvez envoyer {n} vidéos par jour. Réessayez demain.", "Puedes enviar {n} vídeos al día. Inténtalo mañana.", "Можно отправлять {n} видео в день. Попробуйте завтра.", "每天最多发送 {n} 个视频，请明天再试。"],
  subFailed: ["This file could not be made into a video. Try another clip (MP4, MOV or WebM).", "تعذّر صنع فيديو من هذا الملف. جرّب مقطعاً آخر (MP4 أو MOV أو WebM).", "Aus dieser Datei ließ sich kein Video machen. Versuch einen anderen Clip (MP4, MOV oder WebM).", "Impossible d'en faire une vidéo. Essayez un autre extrait (MP4, MOV ou WebM).", "No se pudo hacer un vídeo con este archivo. Prueba otro clip (MP4, MOV o WebM).", "Из этого файла не получилось видео. Попробуйте другой ролик (MP4, MOV или WebM).", "无法用此文件制作视频。请换一个片段（MP4、MOV 或 WebM）。"],
  subReview: ["Video from {user} · {passage} · {reciter}", "فيديو من {user} · {passage} · {reciter}", "Video von {user} · {passage} · {reciter}", "Vidéo de {user} · {passage} · {reciter}", "Vídeo de {user} · {passage} · {reciter}", "Видео от {user} · {passage} · {reciter}", "来自 {user} 的视频 · {passage} · {reciter}"],
  subBy: ["Filmed by {user}", "تصوير {user}", "Gefilmt von {user}", "Filmé par {user}", "Grabado por {user}", "Снято: {user}", "拍摄：{user}"],
  subApprovedBy: ["Approved by {user} and posted in {channel}.", "اعتمده {user} ونُشر في {channel}.", "Freigegeben von {user}, gepostet in {channel}.", "Approuvée par {user}, publiée dans {channel}.", "Aprobado por {user} y publicado en {channel}.", "Одобрено: {user}, опубликовано в {channel}.", "已由 {user} 批准并发布在 {channel}。"],
  // ---- a whole Quran server: /setup server (src/home.js) --------------------------------------------
  serverDone: ["Done. Everything is in place; start from {welcome}. Members send their clips in {inbox}.","تم، كل شيء جاهز. ابدأ من {welcome}، ويرسل الأعضاء مقاطعهم في {inbox}.","Fertig, alles ist eingerichtet. Fang bei {welcome} an; Mitglieder schicken ihre Clips in {inbox}.","C'est fait, tout est en place. Commencez par {welcome} ; les membres envoient leurs extraits dans {inbox}.","Listo, todo está en su sitio. Empieza por {welcome}; los miembros envían sus clips en {inbox}.","Готово, всё на месте. Начните с {welcome}; участники присылают ролики в {inbox}.","完成，一切就绪。从 {welcome} 开始；成员在 {inbox} 发送片段。"],
  serverPartial: ["Partly done: {n} rooms could not be made. Give the bot Manage Channels, Manage Roles and Manage Permissions, then run /setup server again: it adds only what is missing.","تم جزئياً: تعذّر إنشاء {n} من الرومات. امنح البوت صلاحيات إدارة الرومات والرتب والصلاحيات، ثم أعد ‎/setup server، فيضيف الناقص فقط.","Teilweise fertig: {n} Räume ließen sich nicht anlegen. Gib dem Bot „Kanäle verwalten“, „Rollen verwalten“ und „Berechtigungen verwalten“ und führe /setup server erneut aus: es ergänzt nur das Fehlende.","En partie fait : {n} salons n'ont pas pu être créés. Donnez au bot Gérer les salons, Gérer les rôles et Gérer les permissions, puis relancez /setup server : il n'ajoute que ce qui manque.","Hecho en parte: no se pudieron crear {n} salas. Dale al bot Gestionar canales, Gestionar roles y Gestionar permisos y vuelve a ejecutar /setup server: solo añade lo que falta.","Готово частично: не удалось создать комнат: {n}. Дайте боту права на управление каналами, ролями и правами и снова выполните /setup server — он добавит только недостающее.","部分完成：有 {n} 个频道无法创建。请授予机器人“管理频道”“管理角色”和“管理权限”，然后再次运行 /setup server：只会补上缺少的部分。"],

  homeCatQuran: ["The Noble Quran", "القرآن الكريم", "Der edle Koran", "Le Noble Coran", "El Noble Corán", "Благородный Коран", "尊贵的古兰经"],
  homeCatShare: ["Share", "شارك", "Teilen", "Partager", "Compartir", "Делитесь", "分享"],
  homeCatRecite: ["Recitation", "التلاوة", "Rezitation", "Récitation", "Recitación", "Чтение", "诵读"],
  homeCatStaff: ["Review", "المراجعة", "Prüfung", "Relecture", "Revisión", "Проверка", "审核"],
  homeWelcomeRoom: ["welcome", "الترحيب", "willkommen", "bienvenue", "bienvenida", "добро-пожаловать", "欢迎"],
  homeVideosRoom: ["quran-videos", "فيديوهات-القرآن", "koran-videos", "videos-du-coran", "videos-del-coran", "видео-корана", "古兰经视频"],
  homeAyatRoom: ["ayah-of-the-day", "آية-اليوم", "vers-des-tages", "verset-du-jour", "aleya-del-dia", "аят-дня", "每日经文"],
  homeAzkarRoom: ["azkar", "الأذكار", "adhkar", "adhkar", "adhkar", "азкары", "记念词"],
  homeDuasRoom: ["duas", "الأدعية", "bittgebete", "invocations", "suplicas", "дуа", "祈祷词"],
  homePrayerRoom: ["prayer-times", "مواقيت-الصلاة", "gebetszeiten", "heures-de-priere", "horarios-de-oracion", "время-намаза", "礼拜时间"],
  homeInboxRoom: ["send-a-video", "أرسل-فيديو", "video-senden", "envoyer-une-video", "enviar-un-video", "отправить-видео", "发送视频"],
  homeInboxTopic: [
    "Send your own clip of nature (sky, sea, mountains, rain), 4 seconds to 2 minutes, no people. The bot removes its sound, puts ayahs and a recitation on it; after a moderator's look it is posted in the member videos.",
    "أرسل مقطعاً صوّرته للطبيعة (سماء، بحر، جبال، مطر) من ٤ ثوانٍ إلى دقيقتين، بلا أشخاص. يحذف البوت صوته ويضع عليه آيات وتلاوة، وبعد مراجعة المشرف يُنشر في فيديوهات الأعضاء.",
    "Schick einen selbst gefilmten Naturclip (Himmel, Meer, Berge, Regen), 4 Sekunden bis 2 Minuten, ohne Menschen. Der Bot entfernt den Ton, legt Verse und eine Rezitation darauf; nach einem Blick der Moderatoren erscheint er bei den Mitglieder-Videos.",
    "Envoyez un extrait de nature que vous avez filmé (ciel, mer, montagnes, pluie), de 4 secondes à 2 minutes, sans personnes. Le bot retire son son, y met des versets et une récitation ; après un regard d'un modérateur, il est publié dans les vidéos des membres.",
    "Envía un clip de naturaleza grabado por ti (cielo, mar, montañas, lluvia), de 4 segundos a 2 minutos, sin personas. El bot quita su sonido y le pone aleyas y una recitación; tras la revisión de un moderador se publica en los vídeos de los miembros.",
    "Пришлите снятый вами ролик природы (небо, море, горы, дождь) от 4 секунд до 2 минут, без людей. Бот уберёт звук, наложит аяты и чтение; после проверки модератором ролик появится в видео участников.",
    "发送你自己拍摄的自然片段（天空、大海、山、雨），4 秒到 2 分钟，不要有人物。机器人会去掉原声，加上经文和诵读；经版主查看后发布在成员视频中。",
  ],
  homeGalleryRoom: ["member-videos", "فيديوهات-الأعضاء", "mitglieder-videos", "videos-des-membres", "videos-de-miembros", "видео-участников", "成员视频"],
  homeChatRoom: ["chat", "نقاش", "chat", "discussion", "charla", "общение", "聊天"],
  homeQuizRoom: ["quiz", "المسابقة", "quiz", "quiz", "concurso", "викторина", "问答"],
  homePanelRoom: ["recitation-panel", "لوحة-التلاوة", "rezitation", "panneau-de-recitation", "panel-de-recitacion", "панель-чтения", "诵读面板"],
  homeVoiceRoom: ["Quran around the clock", "القرآن على مدار الساعة", "Koran rund um die Uhr", "Le Coran en continu", "Corán sin parar", "Коран круглосуточно", "古兰经全天候"],
  homeCatStart: ["Start here", "ابدأ هنا", "Hier starten", "Commencer ici", "Empieza aquí", "Начните здесь", "从这里开始"],
  homeStartRoom: ["choose-language", "اختر-لغتك", "sprache-wählen", "choisir-la-langue", "elige-idioma", "выбор-языка", "选择语言"],
  homeVoiceShort: ["Quran 24/7", "القرآن 24/7", "Koran 24/7", "Coran 24/7", "Corán 24/7", "Коран 24/7", "古兰经 24/7"],
  homeChoose: [
    "**English**: choose your language. The rooms, the posts and the bot's answers then show in it. Change it any time with the other button.",
    "**العربية**: اختر لغتك، فتظهر لك الغرف والمنشورات وردود البوت بها. تستطيع تغييرها متى شئت بالزر الآخر.",
    "**Deutsch**: Wähle deine Sprache. Räume, Beiträge und die Antworten des Bots erscheinen dann darin. Mit dem anderen Knopf jederzeit änderbar.",
    "**Français** : choisis ta langue. Les salons, les publications et les réponses du bot s'affichent alors dans celle-ci. Change-la quand tu veux avec l'autre bouton.",
    "**Español**: elige tu idioma. Las salas, las publicaciones y las respuestas del bot se mostrarán en él. Cámbialo cuando quieras con el otro botón.",
    "**Русский**: выберите язык. Комнаты, публикации и ответы бота будут на нём. Сменить можно в любой момент другой кнопкой.",
    "**简体中文**：选择你的语言，频道、帖子和机器人的回复都会以该语言显示。随时可用另一个按钮更改。",
  ],
  langChosen: [
    "Done: you now see the server in English.",
    "تم: صرت ترى السيرفر بالعربية.",
    "Erledigt: Du siehst den Server jetzt auf Deutsch.",
    "C'est fait : tu vois maintenant le serveur en français.",
    "Hecho: ahora ves el servidor en español.",
    "Готово: теперь вы видите сервер на русском.",
    "完成：你现在以简体中文查看本服务器。",
  ],
  langOwner: [
    "You own this server, so you already see every language's rooms. Members get theirs from these buttons.",
    "أنت مالك السيرفر، فترى رومات كل اللغات أصلاً. الأعضاء يختارون لغتهم من هذه الأزرار.",
    "Dir gehört dieser Server, du siehst also schon die Räume aller Sprachen. Mitglieder wählen ihre mit diesen Knöpfen.",
    "Tu es le propriétaire du serveur : tu vois déjà les salons de toutes les langues. Les membres choisissent la leur avec ces boutons.",
    "Eres el dueño del servidor: ya ves las salas de todos los idiomas. Los miembros eligen el suyo con estos botones.",
    "Вы владелец сервера и уже видите комнаты всех языков. Участники выбирают свой язык этими кнопками.",
    "你是本服务器的所有者，已经能看到所有语言的频道。成员通过这些按钮选择自己的语言。",
  ],
  homeDailyReviewRoom: ["daily-video-review", "مراجعة-الفيديو-اليومي", "pruefung-tagesvideo", "relecture-video-du-jour", "revision-video-diario", "проверка-видео-дня", "每日视频审核"],
  homeSubReviewRoom: ["member-video-review", "مراجعة-فيديوهات-الأعضاء", "pruefung-mitglieder-videos", "relecture-videos-membres", "revision-videos-miembros", "проверка-видео-участников", "成员视频审核"],
  homeReviewerRole: ["Video reviewer", "مراجع الفيديو", "Video-Prüfer", "Relecteur vidéo", "Revisor de vídeos", "Проверяющий видео", "视频审核员"],
  homeWelcome: [
    "**Welcome to the home of the Noble Quran on Zrzur** 🌿\n\n**Watch:** a new Quran video every day in {videos}, the ayah of the day in {ayat}, azkar in {azkar}, prayer times for Makkah in {prayer}.\n**Listen:** the Quran around the clock in {voice}, with the reciter and surah chosen from {panel}.\n**Share:** send your own nature clip in {inbox}; the bot puts ayahs and a recitation on it, and after a moderator's look it appears in {gallery}.\n**Learn:** the quiz in {quiz}, and /quran, /ayah, /tafsir, /mushaf anywhere.\n\nPlease keep this place calm and respectful, as befits the Book of Allah.",
    "**أهلاً بكم في بيت القرآن الكريم على زرزور** 🌿\n\n**شاهد:** فيديو قرآني جديد كل يوم في {videos}، وآية اليوم في {ayat}، والأذكار في {azkar}، ومواقيت الصلاة بتوقيت مكة في {prayer}.\n**استمع:** القرآن على مدار الساعة في {voice}، وتختار القارئ والسورة من {panel}.\n**شارك:** أرسل مقطعاً صوّرته للطبيعة في {inbox}، فيضع عليه البوت آيات وتلاوة، وبعد مراجعة المشرف يُنشر في {gallery}.\n**تعلّم:** المسابقة في {quiz}، والأوامر ‎/quran و‎/ayah و‎/tafsir و‎/mushaf في كل مكان.\n\nنرجو أن يبقى المكان هادئاً محترماً كما يليق بكتاب الله.",
    "**Willkommen im Haus des edlen Korans auf Zrzur** 🌿\n\n**Ansehen:** jeden Tag ein neues Koran-Video in {videos}, der Vers des Tages in {ayat}, Adhkar in {azkar}, Gebetszeiten für Mekka in {prayer}.\n**Hören:** der Koran rund um die Uhr in {voice}; Rezitator und Sure wählst du in {panel}.\n**Teilen:** schick deinen eigenen Naturclip in {inbox}; der Bot legt Verse und eine Rezitation darauf, und nach einem Blick der Moderatoren erscheint er in {gallery}.\n**Lernen:** das Quiz in {quiz}, und /quran, /ayah, /tafsir, /mushaf überall.\n\nBitte haltet diesen Ort ruhig und respektvoll, wie es dem Buch Allahs gebührt.",
    "**Bienvenue dans la maison du Noble Coran sur Zrzur** 🌿\n\n**Regarder :** une nouvelle vidéo du Coran chaque jour dans {videos}, le verset du jour dans {ayat}, les adhkar dans {azkar}, les heures de prière de La Mecque dans {prayer}.\n**Écouter :** le Coran en continu dans {voice}, récitateur et sourate au choix dans {panel}.\n**Partager :** envoyez votre propre extrait de nature dans {inbox} ; le bot y met des versets et une récitation, et après un regard d'un modérateur il paraît dans {gallery}.\n**Apprendre :** le quiz dans {quiz}, et /quran, /ayah, /tafsir, /mushaf partout.\n\nMerci de garder ce lieu calme et respectueux, comme il convient au Livre d'Allah.",
    "**Bienvenidos a la casa del Noble Corán en Zrzur** 🌿\n\n**Mira:** un nuevo vídeo del Corán cada día en {videos}, la aleya del día en {ayat}, los adhkar en {azkar}, los horarios de oración de La Meca en {prayer}.\n**Escucha:** el Corán sin parar en {voice}; el recitador y la sura se eligen en {panel}.\n**Comparte:** envía tu propio clip de naturaleza en {inbox}; el bot le pone aleyas y una recitación y, tras la revisión de un moderador, aparece en {gallery}.\n**Aprende:** el concurso en {quiz}, y /quran, /ayah, /tafsir, /mushaf en cualquier sitio.\n\nMantengamos este lugar tranquilo y respetuoso, como corresponde al Libro de Allah.",
    "**Добро пожаловать в дом Благородного Корана на Zrzur** 🌿\n\n**Смотрите:** каждый день новое видео Корана в {videos}, аят дня в {ayat}, азкары в {azkar}, время намаза по Мекке в {prayer}.\n**Слушайте:** Коран круглосуточно в {voice}; чтеца и суру можно выбрать в {panel}.\n**Делитесь:** пришлите свой ролик природы в {inbox}; бот наложит аяты и чтение, и после проверки модератором он появится в {gallery}.\n**Учитесь:** викторина в {quiz}, а /quran, /ayah, /tafsir, /mushaf работают везде.\n\nПожалуйста, сохраняйте здесь спокойствие и уважение, как подобает Книге Аллаха.",
    "**欢迎来到 Zrzur 上的尊贵古兰经之家** 🌿\n\n**观看：** 每天在 {videos} 发布新的古兰经视频，{ayat} 有每日经文，{azkar} 有记念词，{prayer} 有麦加礼拜时间。\n**聆听：** {voice} 全天候播放古兰经，在 {panel} 选择诵读者和章节。\n**分享：** 在 {inbox} 发送你自己拍的自然片段；机器人会加上经文和诵读，经版主查看后出现在 {gallery}。\n**学习：** {quiz} 有问答，/quran、/ayah、/tafsir、/mushaf 随处可用。\n\n请让这里保持安静和尊重，这才配得上真主的经典。",
  ],
  subRejectedBy: ["Rejected by {user}.", "رفضه {user}.", "Abgelehnt von {user}.", "Refusée par {user}.", "Rechazado por {user}.", "Отклонено: {user}.", "已由 {user} 拒绝。"],
};

/** Slash command descriptions: [en, ar, de, fr, es, ru, zh-Hans] */
export const CMD = {
  quran: ["Quran recitation in a voice channel", "تلاوة القرآن الكريم في روم صوتي", "Koranrezitation im Sprachkanal", "Récitation du Coran dans un salon vocal", "Recitación del Corán en un canal de voz", "Чтение Корана в голосовом канале", "在语音频道诵读古兰经"],
  start: ["Join the voice channel and recite", "الدخول للروم الصوتي وبدء التلاوة", "Sprachkanal betreten und rezitieren", "Rejoindre le salon vocal et réciter", "Entrar al canal de voz y recitar", "Войти в голосовой канал и читать", "加入语音频道并开始诵读"],
  channelVoice: ["Voice channel (needed the first time)", "الروم الصوتي (مطلوب أول مرة)", "Sprachkanal (beim ersten Mal nötig)", "Salon vocal (requis la première fois)", "Canal de voz (necesario la primera vez)", "Голосовой канал (нужен в первый раз)", "语音频道（首次需要）"],
  stop: ["Stop and leave the voice channel", "إيقاف التلاوة والخروج من الروم", "Anhalten und Sprachkanal verlassen", "Arrêter et quitter le salon vocal", "Detener y salir del canal de voz", "Остановить и выйти из канала", "停止并离开语音频道"],
  surah: ["Play a surah", "تشغيل سورة", "Eine Sure abspielen", "Lire une sourate", "Reproducir una sura", "Включить суру", "播放一章"],
  surahOpt: ["Surah (type a name or number)", "السورة (اكتب الاسم أو الرقم)", "Sure (Name oder Nummer)", "Sourate (nom ou numéro)", "Sura (nombre o número)", "Сура (название или номер)", "章（名称或编号）"],
  reciter: ["Choose the reciter", "اختيار القارئ", "Rezitator wählen", "Choisir le récitateur", "Elegir el recitador", "Выбрать чтеца", "选择诵读者"],
  who: ["Reciter (type to search)", "القارئ (اكتب للبحث)", "Rezitator (zum Suchen tippen)", "Récitateur (tapez pour chercher)", "Recitador (escribe para buscar)", "Чтец (начните вводить)", "诵读者（输入以搜索）"],
  radio: ["Play a live Quran radio", "تشغيل إذاعة قرآن مباشرة", "Live-Koranradio spielen", "Écouter une radio du Coran en direct", "Poner una radio del Corán en directo", "Включить радио Корана", "播放古兰经直播电台"],
  station: ["Station (type to search)", "الإذاعة (اكتب للبحث)", "Sender (zum Suchen tippen)", "Station (tapez pour chercher)", "Emisora (escribe para buscar)", "Станция (начните вводить)", "电台（输入以搜索）"],
  next: ["Skip to the next surah", "السورة التالية", "Zur nächsten Sure", "Sourate suivante", "Siguiente sura", "Следующая сура", "下一章"],
  previous: ["Back to the previous surah", "السورة السابقة", "Zur vorigen Sure", "Sourate précédente", "Sura anterior", "Предыдущая сура", "上一章"],
  volume: ["Set the volume", "التحكم بمستوى الصوت", "Lautstärke einstellen", "Régler le volume", "Ajustar el volumen", "Настроить громкость", "设置音量"],
  percent: ["Volume in percent, 0 to 100", "مستوى الصوت بالمئة من 0 إلى 100", "Lautstärke in Prozent, 0 bis 100", "Volume en pourcentage, 0 à 100", "Volumen en porcentaje, de 0 a 100", "Громкость в процентах, от 0 до 100", "音量百分比，0 至 100"],
  now: ["What plays now", "ما يُتلى الآن", "Was gerade läuft", "Ce qui joue maintenant", "Qué suena ahora", "Что звучит сейчас", "正在播放什么"],
  "247": ["Play around the clock (start again after the last surah)", "التشغيل المستمر (إعادة الختمة بعد سورة الناس)", "Rund um die Uhr (nach der letzten Sure von vorn)", "En continu (reprendre après la dernière sourate)", "Sin parar (volver a empezar tras la última sura)", "Круглосуточно (с начала после последней суры)", "全天候播放（最后一章后重新开始）"],
  onOff: ["On or off", "تفعيل أو إيقاف", "An oder aus", "Activé ou désactivé", "Activado o desactivado", "Вкл. или выкл.", "开启或关闭"],
  ayah: ["Read an ayah with its translation", "قراءة آية مع ترجمتها", "Einen Vers mit Übersetzung lesen", "Lire un verset avec sa traduction", "Leer una aleya con su traducción", "Прочитать аят с переводом", "阅读经文及译文"],
  show: ["Show an ayah", "عرض آية", "Einen Vers zeigen", "Afficher un verset", "Mostrar una aleya", "Показать аят", "显示一节经文"],
  ayahNum: ["Ayah number", "رقم الآية", "Versnummer", "Numéro du verset", "Número de la aleya", "Номер аята", "节号"],
  random: ["A random ayah", "آية عشوائية", "Ein zufälliger Vers", "Un verset au hasard", "Una aleya al azar", "Случайный аят", "随机一节经文"],
  search: ["Search the Quran", "البحث في القرآن", "Im Koran suchen", "Chercher dans le Coran", "Buscar en el Corán", "Поиск в Коране", "搜索古兰经"],
  query: ["Words to find (Arabic or your language)", "الكلمات المطلوبة (بالعربية أو بلغتك)", "Gesuchte Wörter (Arabisch oder deine Sprache)", "Mots à chercher (arabe ou votre langue)", "Palabras (en árabe o en tu idioma)", "Слова для поиска (по-арабски или на вашем языке)", "要找的词（阿拉伯语或你的语言）"],
  private: ["Only you see the answer", "إظهار الرد لك فقط", "Nur du siehst die Antwort", "Vous seul voyez la réponse", "Solo tú ves la respuesta", "Ответ видите только вы", "仅自己可见"],
  tafsir: ["Tafsir of an ayah (Tafsir al-Muyassar)", "تفسير آية (التفسير الميسر)", "Tafsir eines Verses (al-Muyassar)", "Tafsir d'un verset (al-Muyassar)", "Tafsir de una aleya (al-Muyassar)", "Тафсир аята (аль-Муяссар)", "经文注释（简明经注）"],
  mushaf: ["Open the Madinah mushaf at a page", "فتح مصحف المدينة على صفحة", "Den Mushaf von Medina aufschlagen", "Ouvrir le mushaf de Médine", "Abrir el mushaf de Medina", "Открыть Мединский мусхаф", "打开麦地那版古兰经"],
  pageOpt: ["Page, 1 to 604", "رقم الصفحة من 1 إلى 604", "Seite, 1 bis 604", "Page, 1 à 604", "Página, 1 a 604", "Страница, от 1 до 604", "页码，1 至 604"],
  azkar: ["Azkar of Hisn al-Muslim by chapter", "أذكار حصن المسلم حسب الباب", "Azkar aus Hisn al-Muslim nach Kapitel", "Azkar de Hisn al-Muslim par chapitre", "Azkar de Hisn al-Muslim por capítulo", "Азкары «Хисн аль-Муслим» по главам", "《穆斯林堡垒》分章记念"],
  chapter: ["Chapter (type to search; morning and evening if empty)", "الباب (اكتب للبحث؛ أذكار الصباح والمساء إن تُرك فارغاً)", "Kapitel (zum Suchen tippen; leer = Morgen und Abend)", "Chapitre (tapez pour chercher ; vide = matin et soir)", "Capítulo (escribe para buscar; vacío = mañana y tarde)", "Глава (начните вводить; пусто = утро и вечер)", "章节（输入以搜索；留空为早晚记念）"],
  duas: ["Duas from the Quran", "أدعية من القرآن الكريم", "Bittgebete aus dem Koran", "Invocations du Coran", "Súplicas del Corán", "Мольбы из Корана", "古兰经中的祈祷"],
  prayer: ["Prayer times for a city", "مواقيت الصلاة لمدينة", "Gebetszeiten einer Stadt", "Horaires de prière d'une ville", "Horarios de oración de una ciudad", "Время намаза для города", "城市礼拜时间"],
  city: ["City, e.g. Riyadh", "المدينة، مثل الرياض", "Stadt, z. B. Berlin", "Ville, ex. Paris", "Ciudad, p. ej. Madrid", "Город, напр. Казань", "城市，例如 北京"],
  country: ["Country (helps to find the city)", "الدولة (تساعد في إيجاد المدينة)", "Land (hilft beim Finden der Stadt)", "Pays (aide à trouver la ville)", "País (ayuda a encontrar la ciudad)", "Страна (помогает найти город)", "国家（有助于找到城市）"],
  method: ["Calculation method", "طريقة الحساب", "Berechnungsmethode", "Méthode de calcul", "Método de cálculo", "Метод расчёта", "计算方法"],
  hijri: ["Today's Hijri date", "التاريخ الهجري اليوم", "Heutiges Hidschra-Datum", "Date hégirienne du jour", "Fecha de la Hégira de hoy", "Дата по хиджре", "今天的伊斯兰历日期"],
  names: ["The 99 names of Allah", "أسماء الله الحسنى", "Die 99 Namen Allahs", "Les 99 noms d'Allah", "Los 99 nombres de Allah", "99 имён Аллаха", "真主的九十九个尊名"],
  tasbih: ["A tasbih counter", "مسبحة إلكترونية", "Ein Tasbih-Zähler", "Un compteur de tasbih", "Un contador de tasbih", "Счётчик тасбиха", "赞念计数器"],
  dhikr: ["What to say", "الذكر", "Was du sagst", "Ce que vous dites", "Qué decir", "Что произносить", "念什么"],
  quiz: ["Quran quiz with points", "مسابقة القرآن بالنقاط", "Koran-Quiz mit Punkten", "Quiz du Coran avec points", "Concurso del Corán con puntos", "Викторина по Корану с очками", "带积分的古兰经问答"],
  quizStart: ["Start a quiz in this channel", "بدء مسابقة في هذا الروم", "Ein Quiz in diesem Kanal starten", "Lancer un quiz dans ce salon", "Empezar un concurso en este canal", "Начать викторину в этом канале", "在此频道开始问答"],
  rounds: ["Number of questions", "عدد الأسئلة", "Anzahl der Fragen", "Nombre de questions", "Número de preguntas", "Количество вопросов", "题目数量"],
  seconds: ["Seconds per question", "الثواني لكل سؤال", "Sekunden pro Frage", "Secondes par question", "Segundos por pregunta", "Секунд на вопрос", "每题秒数"],
  quizStop: ["Stop the quiz in this channel", "إيقاف المسابقة في هذا الروم", "Das Quiz in diesem Kanal beenden", "Arrêter le quiz de ce salon", "Detener el concurso de este canal", "Остановить викторину в канале", "停止此频道的问答"],
  points: ["Points of a member", "نقاط عضو", "Punkte eines Mitglieds", "Points d'un membre", "Puntos de un miembro", "Очки участника", "成员积分"],
  user: ["Member (you if empty)", "العضو (أنت إن تُرك فارغاً)", "Mitglied (du, wenn leer)", "Membre (vous si vide)", "Miembro (tú si está vacío)", "Участник (вы, если пусто)", "成员（留空为自己）"],
  top: ["The leaderboard", "قائمة المتصدرين", "Die Bestenliste", "Le classement", "La clasificación", "Таблица лидеров", "排行榜"],
  setup: ["Automatic posts and settings (moderators)", "النشر التلقائي والإعدادات (للمشرفين)", "Automatische Beiträge und Einstellungen", "Publications automatiques et réglages", "Publicaciones automáticas y ajustes", "Автопубликации и настройки", "自动发布与设置"],
  setAzkar: ["Post azkar in a channel", "نشر الأذكار في روم", "Azkar in einem Kanal posten", "Publier des azkar dans un salon", "Publicar azkar en un canal", "Публиковать азкары в канале", "在频道发布记念词"],
  setDuas: ["Post duas in a channel", "نشر الأدعية في روم", "Bittgebete in einem Kanal posten", "Publier des invocations dans un salon", "Publicar súplicas en un canal", "Публиковать мольбы в канале", "在频道发布祈祷"],
  setAyat: ["Post ayahs with their image in a channel", "نشر الآيات مع صورها في روم", "Verse mit Bild in einem Kanal posten", "Publier des versets en image dans un salon", "Publicar aleyas con imagen en un canal", "Публиковать аяты с картинкой", "在频道发布经文图片"],
  setAdhan: ["Adhan notices for a city in a channel", "تنبيهات الأذان لمدينة في روم", "Gebetsrufe einer Stadt in einem Kanal", "Rappels d'adhan d'une ville dans un salon", "Avisos del adhan de una ciudad en un canal", "Уведомления об азане для города", "在频道发布城市宣礼提醒"],
  setOff: ["Turn an automatic post off", "إيقاف نشر تلقائي", "Einen automatischen Beitrag abschalten", "Désactiver une publication automatique", "Desactivar una publicación automática", "Выключить автопубликацию", "关闭一项自动发布"],
  setShow: ["Show the settings of this server", "عرض إعدادات هذا السيرفر", "Einstellungen dieses Servers zeigen", "Afficher les réglages du serveur", "Mostrar los ajustes del servidor", "Показать настройки сервера", "显示本服务器的设置"],
  setLanguage: ["The bot's language in this server","لغة البوت في هذا السيرفر","Sprache des Bots auf diesem Server","Langue du bot sur ce serveur","Idioma del bot en este servidor","Язык бота на этом сервере","机器人在本服务器的语言"],
  channelText: ["Text channel", "الروم الكتابي", "Textkanal", "Salon textuel", "Canal de texto", "Текстовый канал", "文字频道"],
  every: ["How often", "كل كم", "Wie oft", "À quelle fréquence", "Con qué frecuencia", "Как часто", "频率"],
  role: ["Role to mention (optional)", "رتبة للتنبيه (اختياري)", "Rolle zum Erwähnen (optional)", "Rôle à mentionner (facultatif)", "Rol a mencionar (opcional)", "Роль для упоминания (необязательно)", "要提及的身份组（可选）"],
  morningEvening: ["Also post morning and evening azkar after Fajr and Asr", "نشر أذكار الصباح والمساء بعد الفجر والعصر", "Auch Morgen- und Abend-Azkar nach Fadschr und Asr", "Aussi les azkar du matin et du soir après Fajr et Asr", "También azkar de mañana y tarde tras Fajr y Asr", "Также утренние и вечерние азкары после Фаджра и Асра", "在晨礼和晡礼后也发布早晚记念"],
  feature: ["Which one", "أيها", "Welcher", "Lequel", "Cuál", "Что именно", "哪一项"],
  language: ["Language", "اللغة", "Sprache", "Langue", "Idioma", "Язык", "语言"],
  setPanel: ["Post the live Quran panel in a text channel","نشر لوحة القرآن المباشرة في روم كتابي","Das Live-Koran-Panel in einem Textkanal posten","Publier le panneau du Coran dans un salon textuel","Publicar el panel del Corán en un canal de texto","Разместить панель Корана в текстовом канале","在文字频道发布古兰经直播面板"],
  setServer: ["Make this a whole Quran server: rooms, recitation, adhan, videos","اجعل هذا السيرفر سيرفر قرآن كاملاً: رومات وتلاوة وأذان وفيديوهات","Mach das zu einem ganzen Koran-Server: Räume, Rezitation, Adhan, Videos","Faire de ce serveur un serveur Coran complet : salons, récitation, adhan, vidéos","Convertir este servidor en un servidor del Corán completo: salas, recitación, adhan, vídeos","Сделать сервер полностью кораническим: комнаты, чтение, азан, видео","将本服务器设为完整的古兰经服务器：频道、诵读、宣礼、视频"],
  setCreate: ["Create a Quran category: a panel room and a 24/7 voice room","إنشاء قسم للقرآن: روم للوحة وروم صوتي على مدار الساعة","Koran-Kategorie anlegen: Panel-Raum und 24/7-Sprachraum","Créer une catégorie Coran : salon panneau et salon vocal 24/7","Crear una categoría Corán: sala de panel y sala de voz 24/7","Создать раздел Корана: панель и голосовая комната 24/7","创建古兰经分类：面板频道和全天候语音频道"],
  everyone: ["Everyone may use the panel buttons (default: moderators)","السماح للجميع باستخدام أزرار اللوحة (الافتراضي: المشرفون)","Alle dürfen die Panel-Knöpfe nutzen (Standard: Moderation)","Tout le monde peut utiliser les boutons (par défaut : modération)","Todos pueden usar los botones (por defecto: moderación)","Кнопки панели для всех (по умолчанию: модераторы)","所有人都可使用面板按钮（默认：管理员）"],
  help: ["All commands of the Quran bot", "كل أوامر بوت القرآن", "Alle Befehle des Koran-Bots", "Toutes les commandes du bot Coran", "Todos los comandos del bot del Corán", "Все команды бота Корана", "古兰经机器人的所有命令"],
  jumuah: ["Friday: sunnahs, Al-Kahf, posts and the live Friday prayer", "الجمعة: السنن والكهف والمنشورات وبث صلاة الجمعة", "Freitag: Sunna, Al-Kahf, Beiträge und Freitagsgebet live", "Vendredi : sunnas, Al-Kahf, publications et prière en direct", "Viernes: sunnas, Al-Kahf, publicaciones y oración en directo", "Пятница: сунны, «Аль-Кахф», посты и намаз в эфире", "主麻日：圣行、山洞章、帖子和主麻拜直播"],
  jumuahShow: ["The sunnahs of Friday", "سنن يوم الجمعة", "Die Sunna des Freitags", "Les sunnas du vendredi", "Las sunnas del viernes", "Сунны пятницы", "主麻日的圣行"],
  jumuahSetup: ["Friday posts in a channel (moderators)", "منشورات الجمعة في روم (للمشرفين)", "Freitagsbeiträge in einem Kanal (Moderation)", "Publications du vendredi dans un salon (modération)", "Publicaciones del viernes en un canal (moderación)", "Пятничные посты в канале (модераторы)", "在频道发布主麻日帖子（管理员）"],
  jumuahStop: ["Stop the Friday posts (moderators)", "إيقاف منشورات الجمعة (للمشرفين)", "Freitagsbeiträge beenden (Moderation)", "Arrêter les publications du vendredi (modération)", "Detener las publicaciones del viernes (moderación)", "Выключить пятничные посты (модераторы)", "停止主麻日帖子（管理员）"],
  khutbah: ["Play the live Friday prayer from Makkah in the voice room", "بث صلاة الجمعة مباشرة من مكة في الروم الصوتي", "Das Freitagsgebet live aus Mekka im Sprachkanal spielen", "Diffuser la prière du vendredi en direct de La Mecque", "Emitir la oración del viernes en directo desde La Meca", "Транслировать пятничный намаз из Мекки", "在语音频道直播麦加主麻拜"],
  cityOpt: ["City (the adhan city if empty)", "المدينة (مدينة الأذان إن تُركت فارغة)", "Stadt (sonst die Stadt des Gebetsrufs)", "Ville (sinon celle de l'adhan)", "Ciudad (si no, la del adhan)", "Город (иначе город азана)", "城市（留空则用宣礼城市）"],
  secondLang: ["Second language", "لغة ثانية", "Zweite Sprache", "Deuxième langue", "Segundo idioma", "Второй язык", "第二语言"],
};

/** Localization map for a CMD entry, keyed the way the API expects */
export function localizations(key) {
  const texts = CMD[key];
  return Object.fromEntries(LANGS.slice(1).map((lang, i) => [lang, texts[i + 1]]));
}

/** The six non-English forms of a message, keyed by language */
export function messageLocalizations(key, vars = {}) {
  return Object.fromEntries(LANGS.slice(1).map((lang) => [lang, t(key, lang, vars)]));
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
  return localSurahName(n, lang);
}

export function reciterName(id, lang) {
  if (id === "rotate") return t("rotate", lang);
  return reciterLabel(id, lang);
}

export function t(key, lang, vars = {}) {
  const entry = M[key];
  if (!entry) return key;
  const text = entry[LANGS.indexOf(lang)] ?? entry[0];
  return text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** "every 2 hours" style wording for minutes */
export function interval(min, lang) {
  return min % 60 === 0 ? t("hours", lang, { n: min / 60 }) : t("minutes", lang, { n: min });
}

export const hasKey = (key) => key in M;
/** All messages, for the tests */
export const MESSAGES = M;
export { RECITERS };
