import { db } from '@/lib/db';
import { workingMemory } from '@/lib/schema';
import { eq } from 'drizzle-orm';

export class MemoryService {
    /**
     * Load all working memory for a project
     */
    static async loadMemory(projectId: string): Promise<{ scope: string; content: string }[]> {
        const memories = await db.select()
            .from(workingMemory)
            .where(eq(workingMemory.projectId, projectId));
        return memories.map(m => ({ scope: m.scope, content: m.content }));
    }

    /**
     * Update (upsert) memory for a specific scope
     */
    static async updateMemory(projectId: string, userId: string, scope: string, content: string): Promise<void> {
        const memoryId = `${projectId}:${scope}`;
        await db.insert(workingMemory)
            .values({ id: memoryId, scope, projectId, userId, content, updatedAt: new Date() })
            .onConflictDoUpdate({
                target: workingMemory.id,
                set: { content, updatedAt: new Date() },
            });
    }

    /**
     * Format memories for injection into agent context
     */
    static formatForContext(memories: { scope: string; content: string }[]): string {
        if (memories.length === 0) return '';

        const formatted = memories.map(m => `### ${m.scope}\n${m.content}`).join('\n\n');

        return `# Working Memory

<memory_instructions>
This is your persistent memory from previous interactions with this project.
- Use this context to maintain consistency and avoid repeating past mistakes
- Update memory when you discover new patterns, preferences, or make architectural decisions
- Keep memory entries compact and high-signal
</memory_instructions>

${formatted}`;
    }
}
