import fs from 'fs/promises';
import path from 'path';
import matter from 'gray-matter';
import type { Sandbox, FileUpload } from '@/sandbox';
import type {
  Skill,
  SkillManifestEntry,
  SkillFrontmatter,
  SkillScript,
} from '../types';

const SKILLS_DIR = path.join(process.cwd(), 'src/skills');
const SKILL_CATEGORIES = ['integrations', 'libraries', 'workflows'] as const;

/**
 * SkillsService - Unified service for skills management
 *
 * Provides a clean API for:
 * - Loading skills from disk (cached)
 * - Syncing skills to sandbox
 * - Getting skills for context injection
 */
export class SkillsService {
  private static skillsCache: Skill[] | null = null;

  // ============================================
  // PUBLIC API
  // ============================================

  /**
   * Get all available skills (cached)
   */
  static async getSkills(): Promise<Skill[]> {
    if (this.skillsCache) return this.skillsCache;
    this.skillsCache = await this.loadSkillsFromDisk();
    return this.skillsCache;
  }

  /**
   * Get skills manifest entries for context injection
   */
  static async getSkillsForContext(): Promise<SkillManifestEntry[]> {
    const skills = await this.getSkills();
    return skills.map(s => s.manifest);
  }

  /**
   * Sync all skills to sandbox (on project creation)
   */
  static async syncToSandbox(sandbox: Sandbox): Promise<void> {
    console.time('[Skills] Syncing skills to sandbox...');

    const skills = await this.getSkills();

    if (skills.length === 0) {
      console.log('[Skills] No skills found to sync');
      return;
    }

    // Collect all files to upload in a single batch
    const filesToUpload: FileUpload[] = [];

    // Add manifest.json
    const manifest = {
      version: '1.0',
      skills: skills.map(s => s.manifest),
    };
    filesToUpload.push({
      path: '.skills/manifest.json',
      code: JSON.stringify(manifest, null, 2),
    });

    // Collect all skill files
    for (const skill of skills) {
      const skillFiles = await this.collectSkillFiles(skill);
      filesToUpload.push(...skillFiles);
    }

    // Upload all files in a single batch
    await sandbox.uploadFiles(filesToUpload);

    console.log(`[Skills] Synced ${skills.length} skills (${filesToUpload.length} files)`);
    console.timeEnd('[Skills] Syncing skills to sandbox...');
  }

  /**
   * Check if skills are synced to sandbox
   */
  static async isSynced(sandbox: Sandbox): Promise<boolean> {
    try {
      const content = await sandbox.readFile('.skills/manifest.json');
      return !!content;
    } catch {
      return false;
    }
  }

  /**
   * Clear skills cache (for development/testing)
   */
  static clearCache(): void {
    this.skillsCache = null;
  }

  // ============================================
  // PRIVATE METHODS
  // ============================================

  /**
   * Load all skills from disk
   */
  private static async loadSkillsFromDisk(): Promise<Skill[]> {
    const skills: Skill[] = [];

    for (const category of SKILL_CATEGORIES) {
      const categoryPath = path.join(SKILLS_DIR, category);

      try {
        const folders = await fs.readdir(categoryPath, { withFileTypes: true });

        for (const folder of folders) {
          if (!folder.isDirectory()) continue;

          try {
            const skill = await this.parseSkillFolder(categoryPath, folder.name, category);
            if (skill) skills.push(skill);
          } catch (err) {
            console.warn(`[Skills] Failed to parse skill ${folder.name}:`, err);
          }
        }
      } catch {
        // Category folder doesn't exist
      }
    }

    return skills;
  }

  /**
   * Parse a skill folder into a Skill object
   */
  private static async parseSkillFolder(
    categoryPath: string,
    folderName: string,
    category: typeof SKILL_CATEGORIES[number]
  ): Promise<Skill | null> {
    const skillPath = path.join(categoryPath, folderName);
    const skillMdPath = path.join(skillPath, 'SKILL.md');

    // Read and parse SKILL.md
    const content = await fs.readFile(skillMdPath, 'utf-8');
    const { data } = matter(content);
    const frontmatter = data as SkillFrontmatter;

    // Get all files in skill folder
    const files = await this.getAllFiles(skillPath);
    const relativeFiles = files.map(f => path.relative(SKILLS_DIR, f));

    // Get references
    const refsPath = path.join(skillPath, 'references');
    let references: string[] = [];
    try {
      const refFiles = await fs.readdir(refsPath);
      references = refFiles
        .filter(f => f.endsWith('.md'))
        .map(f => `.skills/${category}/${folderName}/references/${f}`);
    } catch {
      // No references folder
    }

    // Get scripts
    const scripts: SkillScript[] = [];
    if (frontmatter.scripts && Array.isArray(frontmatter.scripts)) {
      for (const scriptMeta of frontmatter.scripts) {
        const scriptPath = path.join(skillPath, 'scripts', scriptMeta.file);
        try {
          await fs.access(scriptPath);
          scripts.push({
            id: scriptMeta.file.replace(/\.[^.]+$/, ''),
            description: scriptMeta.description || '',
            path: `.skills/${category}/${folderName}/scripts/${scriptMeta.file}`,
            trigger: scriptMeta.trigger || 'ondemand',
          });
        } catch {
          console.warn(`[Skills] Script not found: ${scriptMeta.file} in ${folderName}`);
        }
      }
    }

    const skillId = frontmatter.name || folderName;

    return {
      id: skillId,
      category: this.normalizeCategory(category),
      path: skillPath,
      files: relativeFiles,
      manifest: {
        id: skillId,
        name: frontmatter.name || folderName,
        description: frontmatter.description || '',
        category: frontmatter.category || this.normalizeCategory(category),
        requires: frontmatter.requires,
        path: `.skills/${category}/${folderName}/SKILL.md`,
        references,
        scripts,
        tags: frontmatter.tags,
      },
    };
  }

  /**
   * Collect all files for a skill as FileUpload objects
   */
  private static async collectSkillFiles(skill: Skill): Promise<FileUpload[]> {
    const files: FileUpload[] = [];

    for (const relativePath of skill.files) {
      const fullPath = path.join(SKILLS_DIR, relativePath);
      const content = await fs.readFile(fullPath, 'utf-8');
      files.push({
        path: `.skills/${relativePath}`,
        code: content,
      });
    }

    return files;
  }

  /**
   * Get all files in a directory recursively
   */
  private static async getAllFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...await this.getAllFiles(fullPath));
      } else {
        files.push(fullPath);
      }
    }

    return files;
  }

  /**
   * Convert folder name to category type
   */
  private static normalizeCategory(folder: string): 'integration' | 'library' | 'workflow' {
    switch (folder) {
      case 'integrations':
        return 'integration';
      case 'libraries':
        return 'library';
      case 'workflows':
        return 'workflow';
      default:
        return 'library';
    }
  }
}
