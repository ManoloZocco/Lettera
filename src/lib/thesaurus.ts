export interface Synonym {
  word: string;
  score?: number;
}

/**
 * Fetches synonyms for a given word and language.
 * Currently supports English (Datamuse) and has a placeholder for Italian.
 */
export async function fetchSynonyms(word: string, lang: string = "en"): Promise<Synonym[]> {
  const trimmed = word.trim().toLowerCase();
  if (!trimmed) return [];

  try {
    if (lang === "it") {
      // For Italian, we can use a different service or a scraper if needed.
      // For now, let's use a public API if available or fallback.
      // Note: Italian synonyms are harder to find via free simple APIs.
      // This is a placeholder for a better Italian implementation.
      return fetchItalianSynonyms(trimmed);
    }

    // Default: English via Datamuse API
    const response = await fetch(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(trimmed)}&max=10`);
    if (!response.ok) throw new Error("Failed to fetch synonyms");
    const data = await response.json();
    return data.map((item: any) => ({
      word: item.word,
      score: item.score
    }));
  } catch (err) {
    console.error("Thesaurus error:", err);
    return [];
  }
}

/**
 * Placeholder for Italian synonyms. 
 * Real implementation might need a specific provider or a local database.
 */
async function fetchItalianSynonyms(word: string): Promise<Synonym[]> {
  // Using a simulated or simple public endpoint if found, 
  // otherwise returning empty for now to avoid broken UI.
  // Many developers use Wiktionary or similar for this.
  try {
    // Example using a generic dictionary API that might support multiple langs
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/it/${encodeURIComponent(word)}`);
    if (!response.ok) return [];
    const data = await response.json();
    
    const synonyms: Synonym[] = [];
    if (Array.isArray(data)) {
      data.forEach(entry => {
        entry.meanings?.forEach((meaning: any) => {
          meaning.synonyms?.forEach((syn: string) => {
            if (!synonyms.find(s => s.word === syn)) {
              synonyms.push({ word: syn });
            }
          });
        });
      });
    }
    return synonyms.slice(0, 10);
  } catch {
    return [];
  }
}
