import { db } from "@/lib/db";
import {
  projectDatabaseBindings,
  type ProjectDatabaseBinding,
} from "@/lib/schema";
import { generateUUID } from "@/lib/utils";
import { eq, and, isNull } from "drizzle-orm";

/**
 * Project Database Binding Service
 * Manages the abstraction layer between projects and database providers
 * This service is provider-agnostic and can work with Supabase, Neon, etc.
 */
export class ProjectDatabaseBindingService {
  /**
   * Get active bindings for a project
   */
  static async getProjectBindings(projectId: string): Promise<ProjectDatabaseBinding | null> {
    const [binding] = await db
      .select()
      .from(projectDatabaseBindings)
      .where(
        and(
          eq(projectDatabaseBindings.projectId, projectId),
          eq(projectDatabaseBindings.isPrimary, true),
          isNull(projectDatabaseBindings.disconnectedAt)
        )
      )
      .limit(1);

    return binding || null;
  }
  /**
   * Create a new database binding for a project
   */
  static async createBinding(params: {
    projectId: string;
    provider: "supabase" | "neon";
    supabaseConfig?: {
      projectRef: string;
      projectId: string;
      connectionId?: string | null; // Optional for platform-managed projects
      supabaseUrl: string;
      publishableKey?: string;
      isCloudDatabase?: boolean;
    };
    neonConfig?: {
      projectId: string;
      connectionUri: string;
    };
  }): Promise<ProjectDatabaseBinding> {
    const { projectId, provider } = params;

    // Check if project already has an active binding
    const existingBinding = await this.getProjectBindings(projectId);
    if (existingBinding) {
      throw new Error(
        `Project already has an active database binding. Disconnect the existing binding first.`
      );
    }

    if (provider === "supabase" && params.supabaseConfig) {
      const { projectRef, projectId: spProjectId, isCloudDatabase, connectionId, supabaseUrl, publishableKey } = params.supabaseConfig;

      // Validate required fields
      if (!projectRef || !spProjectId || !supabaseUrl) {
        throw new Error("Missing required Supabase configuration fields");
      }

      const bindingData: typeof projectDatabaseBindings.$inferInsert = {
        id: generateUUID(),
        projectId,
        provider,
        isCloudDatabase: isCloudDatabase || false,
        supabaseProjectId: spProjectId,
        supabaseProjectRef: projectRef,
        supabaseConnectionId: connectionId || null, // null for platform-managed
        supabaseUrl: supabaseUrl,
        publishableKey: publishableKey || null,
        isPrimary: true,
        connectedAt: new Date(),
        disconnectedAt: null,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      console.log("bindingData", bindingData);

      const [binding] = await db
        .insert(projectDatabaseBindings)
        .values(bindingData)
        .returning();

      return binding;
    }

    throw new Error(`Provider ${provider} not yet implemented`);
  }
  /**
  * Get all bindings for a user's connection
  */
  static async getBindingsByConnection(connectionId: string): Promise<ProjectDatabaseBinding[]> {
    return db
      .select()
      .from(projectDatabaseBindings)
      .where(
        and(
          eq(projectDatabaseBindings.supabaseConnectionId, connectionId),
          isNull(projectDatabaseBindings.disconnectedAt)
        )
      );
  }

  /**
   * Check if a binding is platform-managed cloud database(no user connection)
   */
  static isPlatformManaged(binding: ProjectDatabaseBinding): boolean {
    return binding.supabaseConnectionId === null || binding.isCloudDatabase;
  }
}
