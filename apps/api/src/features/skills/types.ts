/**
 * Skills System Types
 *
 * Skills are stored in src/skills/ and synced to sandbox `.skills/` folder.
 * Agent reads skill content via read_file tool.
 *
 * Usage:
 *   SkillsService.getSkills()           - Get all skills
 *   SkillsService.getSkillsForContext() - Get manifest entries for context
 *   SkillsService.syncToSandbox(sandbox) - Sync to sandbox
 */

/**
 * Skill category
 */
export type SkillCategory = 'integration' | 'library' | 'workflow';

/**
 * Full skill object (internal use)
 * Contains manifest + file paths for syncing
 */
export interface Skill {
  /** Skill identifier */
  id: string;

  /** Skill category */
  category: SkillCategory;

  /** Absolute path to skill folder on disk */
  path: string;

  /** All files in the skill folder (relative to skills dir) */
  files: string[];

  /** Manifest entry for context injection */
  manifest: SkillManifestEntry;
}

/**
 * Script definition for pre-flight execution
 */
export interface SkillScript {
  /** Script identifier (filename without extension) */
  id: string;

  /** Brief description of what the script does */
  description: string;

  /** Path to script in sandbox */
  path: string;

  /** When to run: 'preflight' runs before generating code, 'ondemand' runs when explicitly called */
  trigger: 'preflight' | 'ondemand';
}

/**
 * Skill manifest entry (Level 1 - metadata only)
 * This is what gets injected into agent context
 */
export interface SkillManifestEntry {
  /** Skill identifier (folder name) */
  id: string;

  /** Display name */
  name: string;

  /** Description for agent discovery */
  description: string;

  /** Skill category */
  category: SkillCategory;

  /** Required environment variable (for integration skills) */
  requires?: string;

  /** Path to SKILL.md in sandbox */
  path: string;

  /** Paths to reference files */
  references: string[];

  /** Paths to executable scripts */
  scripts: SkillScript[];

  /** Optional tags for discovery */
  tags?: string[];
}

/**
 * Complete skills manifest
 */
export interface SkillsManifest {
  /** Manifest version */
  version: string;

  /** List of available skills */
  skills: SkillManifestEntry[];
}

/**
 * Script metadata in SKILL.md frontmatter
 */
export interface SkillScriptFrontmatter {
  /** Script filename (e.g., "get-domains.sh") */
  file: string;
  /** Brief description */
  description: string;
  /** Trigger type */
  trigger: 'preflight' | 'ondemand';
}

/**
 * Skill metadata from SKILL.md frontmatter
 */
export interface SkillFrontmatter {
  name: string;
  description: string;
  category: SkillCategory;
  requires?: string;
  tags?: string[];
  /** Scripts that can be executed */
  scripts?: SkillScriptFrontmatter[];
}
