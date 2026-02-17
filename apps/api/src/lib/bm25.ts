/**
 * BM25 Search Implementation
 *
 * BM25 (Best Matching 25) is a ranking function used for information retrieval.
 * It's an improvement over TF-IDF that handles document length normalization better.
 */

export interface SearchableItem {
    name: string;
    description: string;
    integration: string;
}

interface TokenizedItem extends SearchableItem {
    tokens: string[];
    tokenCounts: Map<string, number>;
}

export interface BM25Index {
    items: TokenizedItem[];
    documentFrequencies: Map<string, number>; // term -> number of docs containing it
    avgDocLength: number;
    totalDocs: number;
}

// BM25 parameters (standard values)
const K1 = 1.5; // Term frequency saturation parameter
const B = 0.75; // Document length normalization parameter

/**
 * Tokenize text into searchable terms
 * - Converts to lowercase
 * - Splits on non-alphanumeric characters
 * - Filters out empty strings and very short tokens
 */
function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 1);
}

/**
 * Count occurrences of each token in a list
 */
function countTokens(tokens: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const token of tokens) {
        counts.set(token, (counts.get(token) || 0) + 1);
    }
    return counts;
}

/**
 * Create a BM25 index from a list of searchable items
 * Pre-computes tokenization and document frequencies for fast search
 */
export function createBM25Index(items: SearchableItem[]): BM25Index {
    // Tokenize all items
    const tokenizedItems: TokenizedItem[] = items.map((item) => {
        // Combine name and description for search, with name weighted more
        const searchText = `${item.name} ${item.name} ${item.description}`;
        const tokens = tokenize(searchText);
        return {
            ...item,
            tokens,
            tokenCounts: countTokens(tokens),
        };
    });

    // Calculate document frequencies (how many docs contain each term)
    const documentFrequencies = new Map<string, number>();
    for (const item of tokenizedItems) {
        // Use Set to count each term only once per document
        const uniqueTokens = new Set(item.tokens);
        for (const token of uniqueTokens) {
            documentFrequencies.set(token, (documentFrequencies.get(token) || 0) + 1);
        }
    }

    // Calculate average document length
    const totalTokens = tokenizedItems.reduce((sum, item) => sum + item.tokens.length, 0);
    const avgDocLength = tokenizedItems.length > 0 ? totalTokens / tokenizedItems.length : 0;

    return {
        items: tokenizedItems,
        documentFrequencies,
        avgDocLength,
        totalDocs: items.length,
    };
}

/**
 * Calculate BM25 score for a single document given a query
 */
function computeBM25Score(
    queryTokens: string[],
    item: TokenizedItem,
    index: BM25Index
): number {
    let score = 0;
    const docLength = item.tokens.length;

    for (const queryToken of queryTokens) {
        // Term frequency in this document
        const tf = item.tokenCounts.get(queryToken) || 0;
        if (tf === 0) continue;

        // Document frequency (number of docs containing this term)
        const df = index.documentFrequencies.get(queryToken) || 0;
        if (df === 0) continue;

        // IDF (Inverse Document Frequency)
        // Using the standard BM25 IDF formula with smoothing
        const idf = Math.log(
            (index.totalDocs - df + 0.5) / (df + 0.5) + 1
        );

        // BM25 term score
        // Incorporates document length normalization
        const numerator = tf * (K1 + 1);
        const denominator = tf + K1 * (1 - B + B * (docLength / index.avgDocLength));
        const termScore = idf * (numerator / denominator);

        score += termScore;
    }

    return score;
}

export interface BM25SearchOptions {
    integration?: string;
    limit?: number;
}

/**
 * Search the index using BM25 ranking
 *
 * @param query - Search query string
 * @param index - Pre-built BM25 index
 * @param options - Optional filters and limits
 * @returns Sorted array of matching items (highest score first)
 */
export function bm25Search(
    query: string,
    index: BM25Index,
    options: BM25SearchOptions = {}
): SearchableItem[] {
    const { integration, limit = 5 } = options;
    const queryTokens = tokenize(query);

    if (queryTokens.length === 0) {
        return [];
    }

    // Score all items
    const scoredItems: Array<{ item: TokenizedItem; score: number }> = [];

    for (const item of index.items) {
        // Filter by integration if specified
        if (integration && item.integration !== integration) {
            continue;
        }

        const score = computeBM25Score(queryTokens, item, index);

        // Only include items with positive scores
        if (score > 0) {
            scoredItems.push({ item, score });
        }
    }

    // Sort by score (descending)
    scoredItems.sort((a, b) => b.score - a.score);

    // Return top N results, stripped of internal fields
    return scoredItems.slice(0, limit).map(({ item }) => ({
        name: item.name,
        description: item.description,
        integration: item.integration,
    }));
}
