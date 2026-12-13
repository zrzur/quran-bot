// The passages of the daily Quran videos (proposal 0039): short and whole, each one a complete
// meaning that stands alone, so no video starts or ends in the middle of a thought. Most are
// under a minute with any of the reciters; none needs more than about 90 seconds.
// [surah, first ayah, last ayah]
export const PASSAGES = [
  [1, 1, 7], // Al-Fatiha
  [112, 1, 4], // Al-Ikhlas
  [113, 1, 5], // Al-Falaq
  [114, 1, 6], // An-Nas
  [103, 1, 3], // Al-Asr
  [94, 1, 8], // Ash-Sharh
  [93, 1, 5], // Ad-Duha: "your Lord has not forsaken you"
  [108, 1, 3], // Al-Kawthar
  [110, 1, 3], // An-Nasr
  [97, 1, 5], // Al-Qadr
  [99, 7, 8], // an atom's weight of good
  [102, 1, 8], // At-Takathur
  [95, 1, 8], // At-Tin
  [109, 1, 6], // Al-Kafirun
  [107, 1, 7], // Al-Ma'un
  [89, 27, 30], // the soul at rest
  [2, 255, 255], // Ayat al-Kursi
  [2, 152, 153], // remember Me, I will remember you; patience and prayer
  [2, 155, 157], // the tests, and "to Allah we belong"
  [2, 186, 186], // I am near
  [2, 201, 201], // good in this world and the next
  [3, 8, 8], // let not our hearts deviate
  [3, 139, 139], // do not weaken
  [3, 173, 173], // Allah is sufficient for us
  [3, 190, 191], // the signs in the heavens and the earth
  [6, 162, 163], // my prayer and my sacrifice
  [7, 23, 23], // the prayer of Adam
  [12, 86, 87], // I complain of my grief to Allah; do not despair
  [13, 28, 28], // hearts at rest in His remembrance
  [14, 7, 7], // if you are grateful, I will increase you
  [14, 40, 41], // the prayer of Ibrahim
  [15, 97, 99], // worship your Lord until certainty comes
  [17, 24, 24], // mercy to the parents
  [18, 10, 10], // the prayer of the youths of the cave
  [20, 25, 28], // the prayer of Musa: expand my chest
  [21, 87, 88], // the prayer of Yunus
  [25, 74, 74], // comfort of our eyes
  [29, 69, 69], // those who strive for Us
  [30, 21, 21], // tranquillity, love and mercy
  [33, 41, 42], // remember Allah often
  [35, 15, 15], // you are the ones in need of Allah
  [36, 82, 83], // Be, and it is
  [39, 53, 53], // do not despair of the mercy of Allah
  [40, 60, 60], // call upon Me, I will answer you
  [49, 13, 13], // the noblest of you is the most righteous
  [50, 16, 16], // closer than the jugular vein
  [51, 56, 56], // created to worship
  [55, 26, 27], // all that is on earth will perish
  [59, 22, 22], // He is Allah, the Knower of the unseen
  [65, 3, 3], // He provides from where one does not expect
  [67, 1, 2], // Al-Mulk: to test you, which of you is best in deed
];

/** A passage's id, for the history: "94:1-8" */
export const passageId = ([s, a, b]) => (a === b ? `${s}:${a}` : `${s}:${a}-${b}`);

/**
 * Passages for what a clip shows (Maher, 2026-12-13: ayahs that fit the video). The scene is
 * read from the clip's light and colours (src/scene.js), so these are broad: night, water,
 * sky, green land, mountains and earth, clouds and wind, morning light.
 */
export const THEMED = {
  night: [[6, 96, 97], [36, 37, 40], [86, 1, 3], [81, 17, 18], [25, 61, 62], [3, 190, 191]],
  water: [[55, 19, 22], [25, 53, 53], [16, 14, 14], [21, 30, 30], [45, 12, 12], [18, 109, 109]],
  sky: [[67, 3, 4], [50, 6, 6], [2, 164, 164], [51, 47, 48], [79, 27, 30], [3, 190, 191]],
  green: [[22, 63, 63], [50, 9, 11], [30, 50, 50], [39, 21, 21], [16, 10, 11], [6, 99, 99]],
  mountains: [[88, 17, 20], [27, 88, 88], [78, 6, 7], [59, 21, 21], [35, 27, 28], [13, 3, 3]],
  clouds: [[30, 48, 48], [13, 12, 13], [24, 43, 43], [7, 57, 57], [35, 9, 9]],
  light: [[93, 1, 5], [91, 1, 4], [89, 1, 4], [24, 35, 35]],
};
