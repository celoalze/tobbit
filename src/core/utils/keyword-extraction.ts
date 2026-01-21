// Basic Stopwords collections by language
// This structure allows easy addition of new languages in the future
const STOPWORDS_DB: Record<string, Set<string>> = {
    // Portuguese
    pt: new Set([
        'a', 'o', 'e', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
        'um', 'uma', 'uns', 'umas', 'para', 'por', 'com', 'sem', 'sob', 'sobre',
        'que', 'qual', 'quais', 'como', 'quando', 'onde', 'porque', 'porquê',
        'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'esses', 'essas',
        'aquele', 'aquela', 'aqueles', 'aquelas', 'isto', 'isso', 'aquilo',
        'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas',
        'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas',
        'muito', 'muita', 'muitos', 'muitas', 'pouco', 'pouca', 'poucos', 'poucas',
        'todo', 'toda', 'todos', 'todas', 'outro', 'outra', 'outros', 'outras',
        'mesmo', 'mesma', 'mesmos', 'mesmas', 'tal', 'tais',
        'ser', 'estar', 'ter', 'haver', 'fazer', 'poder', 'dever', 'ir', 'vir',
        'mas', 'mais', 'menos', 'ainda', 'apenas', 'só', 'somente',
        'eu', 'tu', 'ele', 'ela', 'nós', 'vós', 'eles', 'elas',
        'você', 'vocês', 'era', 'foi', 'tinha', 'tem', 'são'
    ]),

    // English
    en: new Set([
        'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
        'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
        'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
        'would', 'could', 'should', 'may', 'might', 'must', 'shall',
        'this', 'that', 'these', 'those', 'it', 'its', 'i', 'you', 'he', 'she',
        'we', 'they', 'my', 'your', 'his', 'her', 'our', 'their',
        'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
        'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some',
        'such', 'no', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
        'just', 'also', 'now', 'here', 'there', 'then', 'once',
        'can', 'cannot', 'am', 'pm'
    ]),

    // Spanish
    es: new Set([
        'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'pero',
        'en', 'de', 'del', 'al', 'con', 'sin', 'sobre', 'entre', 'para', 'por',
        'que', 'cual', 'quien', 'como', 'cuando', 'donde', 'porque',
        'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas',
        'mi', 'tu', 'su', 'nuestro', 'nuestra', 'vuestro', 'vuestra',
        'ser', 'estar', 'tener', 'hacer', 'poder', 'ir', 'ver', 'dar',
        'mas', 'menos', 'muy', 'mucho', 'poco', 'todo', 'nada', 'algo',
        'yo', 'tú', 'él', 'ella', 'nosotros', 'vosotros', 'ellos', 'ellas',
        'ha', 'había', 'he', 'hemos', 'han', 'hay'
    ])
};

// Default fallback set (union of most common ones) if no language detected
const DEFAULT_STOPWORDS = new Set([
    ...Array.from(STOPWORDS_DB.en),
    ...Array.from(STOPWORDS_DB.pt),
    ...Array.from(STOPWORDS_DB.es)
]);

/**
 * Get the set of stopwords for the given language(s).
 * If no supported languages provided, returns a broad default set.
 */
export const getStopwords = (langs: string[]): Set<string> => {
    if (!langs || langs.length === 0) return DEFAULT_STOPWORDS;

    const merged = new Set<string>();
    let hasMatch = false;

    for (const lang of langs) {
        // Handle 'en-US' -> 'en'
        const baseLang = lang.split('-')[0].toLowerCase();
        if (STOPWORDS_DB[baseLang]) {
            for (const word of STOPWORDS_DB[baseLang]) {
                merged.add(word);
            }
            hasMatch = true;
        }
    }

    return hasMatch ? merged : DEFAULT_STOPWORDS;
};

/**
 * Extract meaningful keywords from text, filtering out stopwords
 * based on provided languages.
 */
export const extractKeywords = (text: string, langs: string[] = []): string[] => {
    const stopwords = getStopwords(langs);

    return text
        .toLowerCase()
        .replace(/[^\w\s#@\u00C0-\u00FF]/g, ' ') // Preserve accented chars
        .replace(/\s+/g, ' ')
        .split(' ')
        .filter(word =>
            word.length > 3 &&
            !word.startsWith('@') &&
            !word.startsWith('http') &&
            !stopwords.has(word)
        )
        .slice(0, 10); // Keep top 10 keywords
};

/**
 * Extract hashtags from text
 */
export const extractHashtags = (text: string): string[] => {
    const matches = text.match(/#[\w\u00C0-\u017F]+/g) || [];
    return matches.map(h => h.toLowerCase());
};
