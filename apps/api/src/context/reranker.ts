import type { FileUpload } from '@/sandbox';
import type { ChatMessage } from '@/features/chat/chat.types';

/**
 * Simple glob pattern matcher (supports * and **)
 */
function matchGlob(path: string, pattern: string): boolean {
    // Convert glob pattern to regex
    const regexPattern = pattern
        .replace(/\*\*/g, '.*')      // ** matches any characters
        .replace(/\*/g, '[^/]*')      // * matches any characters except /
        .replace(/\./g, '\\.')        // Escape dots
        .replace(/\?/g, '.')          // ? matches single character
        .replace(/\{/g, '(')          // Convert { to (
        .replace(/\}/g, ')')          // Convert } to )
        .replace(/,/g, '|');          // Convert , to |

    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(path);
}

/**
 * Code Reranker using Relace AI
 * @see https://docs.relace.ai/api-reference/code-reranker/rank-v2
 * 
 * Filters and ranks codebase files by relevance to user's query,
 * excluding files that rarely need changes (UI components, configs, etc.)
 */

// ============================================================================
// Glob Patterns - Files to Exclude from Reranking
// ============================================================================

/**
 * Patterns for files that rarely need changes and should be excluded
 * from reranking to save tokens and improve relevance
 */
const IGNORE_PATTERNS = [
    // UI Component Libraries (rarely modified directly)
    '**/components/ui/**',
    '**/components/shadcn/**',
    '**/ui/**/*.{ts,tsx,js,jsx}',

    // Public/Static Assets
    '**/public/**',
    '**/static/**',
    '**/assets/**/*.{png,jpg,jpeg,gif,svg,ico,woff,woff2,ttf,eot}',

    // Configuration Files (rarely need modification)
    '**/*.config.{js,ts,mjs,cjs}',
    '**/tsconfig*.json',
    '**/jsconfig*.json',
    '**/.eslintrc*',
    '**/.prettierrc*',
    '**/tailwind.config.*',
    '**/vite.config.*',
    '**/next.config.*',
    '**/postcss.config.*',

    // Package Management
    '**/package.json',
    '**/package-lock.json',
    '**/yarn.lock',
    '**/pnpm-lock.yaml',
    '**/bun.lockb',

    // Build Output
    '**/dist/**',
    '**/build/**',
    '**/.next/**',
    '**/out/**',
    '**/.turbo/**',

    // Dependencies
    '**/node_modules/**',

    // Environment & Secrets
    '**/.env*',

    // Git & Version Control
    '**/.git/**',
    '**/.gitignore',
    '**/.gitattributes',

    // IDE & Editor
    '**/.vscode/**',
    '**/.idea/**',
    '**/*.swp',

    // Documentation (unless specifically needed)
    '**/*.md',
    '**/docs/**',

    // Test Files (exclude by default, include if testing-related query)
    '**/*.test.{ts,tsx,js,jsx}',
    '**/*.spec.{ts,tsx,js,jsx}',
    '**/__tests__/**',

    // Type Definitions (usually auto-generated)
    '**/*.d.ts',

    // Lock & Cache Files
    '**/.cache/**',
    '**/coverage/**',
];

// ============================================================================
// Type Definitions
// ============================================================================

interface RelaceRankRequest {
    query: string;
    codebase: Array<{
        filename: string;
        content: string;
    }>;
    token_limit: number;
}

interface RelaceRankResponse {
    results: Array<{
        filename: string;
        score: number;
    }>;
    usage: {
        total_tokens: number;
    };
}

export interface RerankerOptions {
    query: string;
    files: FileUpload[];
    tokenLimit?: number; // Default: 30000 (conservative for context)
    scoreThreshold?: number; // Default: 0.7 (minimum relevance score)
    maxFiles?: number; // Default: 20 (max files to return)
    includePatterns?: string[]; // Override: patterns to force include
    excludePatterns?: string[]; // Additional patterns to exclude
}

export interface RerankerResult {
    files: FileUpload[];
    excluded: {
        byPattern: number;
        byScore: number;
        byTokenLimit: number;
    };
    included: {
        count: number;
        totalTokens: number;
        avgScore: number;
    };
    topFiles: Array<{
        path: string;
        score: number;
    }>;
}

// ============================================================================
// Main Reranker Class
// ============================================================================

export class CodeReranker {
    private apiKey: string;
    private apiUrl = process.env.RELACE_RERANKER_URL || 'https://ranker.endpoint.relace.run/v2/code/rank';

    constructor() {
        this.apiKey = process.env.RELACE_API_KEY || '';
        if (!this.apiKey) {
            console.warn('⚠️  RELACE_API_KEY not found, reranker will skip');
        }
    }

    /**
     * Rerank files by relevance to user's query
     */
    async rerankFiles(options: RerankerOptions): Promise<RerankerResult> {
        const {
            query,
            files,
            tokenLimit = 30000, // Conservative: leave room for other context
            scoreThreshold = 0.7,
            maxFiles = 20,
            includePatterns = [],
            excludePatterns = []
        } = options;

        // If no API key, return all files (graceful degradation)
        if (!this.apiKey) {
            console.log('⏭️  Skipping reranking (no API key)');
            return this.createFallbackResult(files);
        }

        console.log('🔍 Reranking files for query:', query.substring(0, 100));
        console.time('rerank-files');

        // Step 1: Filter files by glob patterns
        const { included, excluded } = this.filterByPatterns(
            files,
            includePatterns,
            excludePatterns
        );

        console.log(`📁 Pattern filtering: ${included.length} included, ${excluded.length} excluded`);

        if (included.length === 0) {
            console.log('⚠️  No files left after pattern filtering');
            return this.createEmptyResult(excluded.length);
        }

        // Step 2: Call Relace API for reranking
        const rankedFiles = await this.callRelaceApi({
            query,
            files: included,
            tokenLimit
        });

        // Step 3: Filter by score and limit
        const filtered = rankedFiles
            .filter(f => f.score >= scoreThreshold)
            .slice(0, maxFiles);

        console.timeEnd('rerank-files');
        console.log(`✅ Reranking complete: ${filtered.map(f => `path: ${f.file.path}, score: ${f.score}`).join(', ')} relevant files`);

        // Calculate stats
        const totalTokens = this.estimateTokens(filtered.map(f => f.file));
        const avgScore = filtered.reduce((sum, f) => sum + f.score, 0) / filtered.length;

        return {
            files: filtered.map(f => f.file),
            excluded: {
                byPattern: excluded.length,
                byScore: rankedFiles.length - filtered.length,
                byTokenLimit: 0 // API handles this
            },
            included: {
                count: filtered.length,
                totalTokens,
                avgScore
            },
            topFiles: filtered.slice(0, 10).map(f => ({
                path: f.file.path,
                score: f.score
            }))
        };
    }

    /**
     * Extracts user query from recent messages
     */
    extractQuery(messages: ChatMessage[]): string {
        // Get the last user message
        const userMessages = messages.filter(m => m.role === 'user');
        if (userMessages.length === 0) return 'modify code';

        const lastUserMessage = userMessages[userMessages.length - 1];

        // Extract text from parts
        const text = lastUserMessage.parts
            ?.filter((part: any) => part.type === 'text')
            .map((part: any) => part.text)
            .join(' ') || '';

        // Limit query length to avoid API issues
        return text.substring(0, 500);
    }

    /**
     * Filters files by glob patterns
     */
    private filterByPatterns(
        files: FileUpload[],
        includePatterns: string[],
        additionalExcludePatterns: string[]
    ): { included: FileUpload[]; excluded: FileUpload[] } {
        const allExcludePatterns = [...IGNORE_PATTERNS, ...additionalExcludePatterns];
        const included: FileUpload[] = [];
        const excluded: FileUpload[] = [];

        for (const file of files) {
            // Force include if matches include pattern
            if (includePatterns.length > 0) {
                const shouldInclude = includePatterns.some(pattern =>
                    matchGlob(file.path, pattern)
                );
                if (shouldInclude) {
                    included.push(file);
                    continue;
                }
            }

            // Check exclude patterns
            const shouldExclude = allExcludePatterns.some(pattern =>
                matchGlob(file.path, pattern)
            );

            if (shouldExclude) {
                excluded.push(file);
            } else {
                included.push(file);
            }
        }

        return { included, excluded };
    }

    /**
     * Calls Relace API for reranking
     */
    private async callRelaceApi(options: {
        query: string;
        files: FileUpload[];
        tokenLimit: number;
    }): Promise<Array<{ file: FileUpload; score: number }>> {
        const { query, files, tokenLimit } = options;

        try {
            // Prepare request
            const request: RelaceRankRequest = {
                query,
                codebase: files.map(f => ({
                    filename: f.path,
                    content: f.code
                })),
                token_limit: tokenLimit
            };

            // Call API
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(request)
            });

            if (!response.ok) {
                throw new Error(`Relace API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json() as RelaceRankResponse;

            console.log(`🎯 Relace API used ${data.usage.total_tokens} tokens`);

            // Map results back to files with scores
            return data.results.map(result => {
                const file = files.find(f => f.path === result.filename);
                return {
                    file: file!,
                    score: result.score
                };
            }).filter(item => item.file !== undefined);

        } catch (error) {
            console.error('❌ Relace API error:', error);
            // Fallback: return all files with neutral score
            return files.map(file => ({ file, score: 0.5 }));
        }
    }

    /**
     * Estimates token count for files (rough approximation)
     */
    private estimateTokens(files: FileUpload[]): number {
        // Rough estimate: 1 token ≈ 4 characters
        const totalChars = files.reduce((sum, f) => sum + f.code.length + f.path.length, 0);
        return Math.ceil(totalChars / 4);
    }

    /**
     * Creates fallback result when API is unavailable
     */
    private createFallbackResult(files: FileUpload[]): RerankerResult {
        return {
            files,
            excluded: {
                byPattern: 0,
                byScore: 0,
                byTokenLimit: 0
            },
            included: {
                count: files.length,
                totalTokens: this.estimateTokens(files),
                avgScore: 0.5
            },
            topFiles: files.slice(0, 10).map(f => ({
                path: f.path,
                score: 0.5
            }))
        };
    }

    /**
     * Creates empty result when no files remain
     */
    private createEmptyResult(excludedCount: number): RerankerResult {
        return {
            files: [],
            excluded: {
                byPattern: excludedCount,
                byScore: 0,
                byTokenLimit: 0
            },
            included: {
                count: 0,
                totalTokens: 0,
                avgScore: 0
            },
            topFiles: []
        };
    }
}

