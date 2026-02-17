/**
 * Skills Feature Module
 *
 * Provides skill loading and sync functionality.
 * Skills are stored in src/skills/ and synced to sandbox .skills/ folder.
 *
 * Usage:
 *   SkillsService.getSkills()           - Get all skills (cached)
 *   SkillsService.getSkillsForContext() - Get manifest entries for context
 *   SkillsService.syncToSandbox(sandbox) - Sync skills to sandbox
 */

export * from './types';
export { SkillsService } from './services/skills.service';
