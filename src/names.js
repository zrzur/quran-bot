// The 99 names of Allah (api.aladhan.com/v1/asmaAlHusna), kept on disk after the first load.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function loadNames({ cacheDir, log = console, fetchImpl = fetch }) {
  const file = join(cacheDir, "names.json");
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    /* not cached */
  }
  try {
    const res = await fetchImpl("https://api.aladhan.com/v1/asmaAlHusna");
    const body = await res.json();
    const names = body.data.map((n) => ({
      number: n.number,
      name: n.name,
      transliteration: n.transliteration,
      meaning: n.en?.meaning ?? "",
    }));
    if (names.length !== 99) throw new Error(`${names.length} names`);
    await mkdir(cacheDir, { recursive: true });
    await writeFile(file, JSON.stringify(names));
    return names;
  } catch (error) {
    log.warn?.(`names of Allah not loaded: ${error.message}`);
    return [];
  }
}
