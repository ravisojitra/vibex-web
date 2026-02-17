import { SupabaseManagementAPI, isSupabaseError } from "supabase-management-js";
import { SupabaseConnectionService } from "./token.service";
import { ProjectDatabaseBindingService } from "./binding.service";
import { SUPABASE_OAUTH_CONFIG } from "../config/oauth.config";
import type { Project, ProjectDatabaseBinding, SupabaseConnection } from "@/lib/schema";
import { parse } from 'dotenv';
import { getOrRecreateSandbox, SandboxFactory } from "@/sandbox";
import FormData from 'form-data';
import * as fs from "fs"

/**
 * Supabase Project types
 */
export interface SupabaseProject {
  id: string;
  ref: string;
  name: string;
  organization_id: string;
  region: string;
  created_at: string;
  status: string;
}

export interface SupabaseOrganization {
  id: string;
  name: string;
  slug?: string;
}

export interface ApiKey {
  id: string;
  name: string;
  type: string;
  api_key: string;
  prefix: string;
  description: string;
  secret_jwt_template?: {
    role: string;
  }
  inserted_at: string;
  updated_at: string;
  hash: string;
}

/**
 * Supabase Management Service V2
 * Uses user-level connections instead of project-level tokens
 * Works with supabase-management-js SDK for all Supabase Management API operations
 */
export class SupabaseManagementService {
  /**
   * Get authenticated management client for a user
   */
  private static async getClient(accessToken: string): Promise<SupabaseManagementAPI> {
    return new SupabaseManagementAPI({ accessToken: accessToken || process.env.SUPABASE_MANAGEMENT_API_TOKEN });
  }

  static async fetchConnectedOrganizations(accessToken: string): Promise<SupabaseOrganization[]> {
    const client = await this.getClient(accessToken);
    const organizations = await client.getOrganizations();
    const projects = await client.getProjects();

    if (projects?.length === 0) {
      return organizations;
    }
    return organizations?.filter((org) => projects.some((project) => project.organization_id === org.id))
  }

  static async setupAuthConfig(accessToken: string, projectRef: string): Promise<void> {
    const response = await this.makeRequest(accessToken, `/projects/${projectRef}/config/auth`, 'GET');
    const body = await response.json();

    let currentUriAllowList = body?.uri_allow_list;
    let newUriAllowList = [];
    if (currentUriAllowList && typeof currentUriAllowList === "string") {
      newUriAllowList = [...currentUriAllowList.split(","), "https://*.daytona.works"];
    } else {
      newUriAllowList = ["https://*.daytona.works"];
    }
    const updateResponse = await this.makeRequest(accessToken, `/projects/${projectRef}/config/auth`, 'PATCH', JSON.stringify({
      uri_allow_list: newUriAllowList.join(","),
    }));
    const updateBody = await updateResponse.json();
  }

  /**
  * Get projects grouped by organization
  */
  static async getProjectsByOrganization(userId: string): Promise<{
    organization: SupabaseConnection;
    projects: SupabaseProject[];
  }[]> {
    const connectedOrganizations = await SupabaseConnectionService.getActiveConnections(userId);

    const projectsByOrganization = [];
    for (const connection of connectedOrganizations) {
      const accessToken = await SupabaseConnectionService.getValidAccessToken(userId, connection.organizationId);
      const projects = await this.getProjectsForOrg(accessToken);
      projectsByOrganization.push({
        organization: {
          id: connection.id,
          organizationId: connection.organizationId,
          organizationName: connection.organizationName,
        },
        projects: projects,
      });
    }
    return projectsByOrganization;
  }

  /**
   * List all Supabase projects for the connected user account
   * Optionally filter by organization
   */
  static async getProjectsForOrg(accessToken: string): Promise<SupabaseProject[]> {
    try {
      const client = await this.getClient(accessToken);
      const projects = await client.getProjects();

      return projects as SupabaseProject[];
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Supabase API error: ${error.message}`);
      }
      throw error;
    }
  }
  /**
  * Wait for project to be ready (polling)
  */
  static async waitForProjectReady(
    accessToken: string,
    supabaseRef: string,
    maxAttempts: number = 10,
    intervalMs: number = 2000
  ): Promise<SupabaseProject> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const project = await this.getProject(accessToken, supabaseRef);

      if (project?.status === "ACTIVE_HEALTHY") {
        return project;
      }

      if (project?.status === "INACTIVE" || project?.status === "REMOVED") {
        throw new Error(`Project ${supabaseRef} is in invalid state: ${project.status}`);
      }

      console.log(`Waiting for Supabase project ${supabaseRef} to be ready (attempt ${attempt + 1}/${maxAttempts})...`);
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }

    throw new Error(`Timeout waiting for Supabase project ${supabaseRef} to be ready`);
  }

  /**
   * Get project details by ref
   */
  static async getProject(accessToken: string, supabaseRef: string): Promise<SupabaseProject | null> {
    try {
      const projects = await this.getProjectsForOrg(accessToken);
      return projects.find(p => p.ref === supabaseRef) || null;
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Failed to get project: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get API keys for a Supabase project
   */
  static async getApiKeys(accessToken: string, supabaseRef: string): Promise<{
    anonKey: string | null;
    publishableKey: string | null;
  }> {
    try {
      const client = await this.getClient(accessToken);
      const keys = await client.getProjectApiKeys(supabaseRef);

      const anonKey = (keys as ApiKey[]).find((k) => k.name === "anon")?.api_key || null;
      const publishableKey = (keys as ApiKey[]).find((k) => k.type === "publishable")?.api_key || null;

      return { anonKey, publishableKey };
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Failed to get API keys: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Link an existing Supabase project to a platform project
   */
  static async linkProjectToUserSupabase(params: {
    userId: string;
    projectId: string;
    supabaseRef: string;
    organizationId: string;
    connectionId: string;
  }): Promise<ProjectDatabaseBinding> {
    const { userId, projectId, supabaseRef, organizationId, connectionId } = params;

    // Wait for project to be ready
    const accessToken = await SupabaseConnectionService.getValidAccessToken(userId, organizationId);
    const project = await this.waitForProjectReady(accessToken, supabaseRef);

    // Get API keys
    const { publishableKey } = await this.getApiKeys(accessToken, supabaseRef);

    if (!publishableKey) {
      throw new Error("Failed to get publishable key for Supabase project");
    }

    const supabaseUrl = `https://${supabaseRef}.supabase.co`;

    // Create binding in database
    const binding = await ProjectDatabaseBindingService.createBinding({
      projectId,
      provider: "supabase",
      supabaseConfig: {
        projectRef: supabaseRef,
        projectId: project.id,
        connectionId,
        supabaseUrl,
        publishableKey: publishableKey || undefined,
        isCloudDatabase: false,
      },
    });

    return binding
  }

  /**
  * Run SQL query on a Supabase project
  */
  static async runQuery(accessToken: string, supabaseRef: string, sql: string): Promise<any> {
    try {
      const client = await this.getClient(accessToken);
      const result = await client.runQuery(supabaseRef, sql);
      console.log("run query result ---->", JSON.stringify(result, null, 2));
      return result;
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`SQL query failed: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Generate supabase project types
   */
  static async generateSupabaseProjectTypes(accessToken: string, supabaseRef: string): Promise<any> {
    try {
      const client = await this.getClient(accessToken);
      const result = await client.getTypescriptTypes(supabaseRef);
      return result.types;
    } catch (error) {
      return null
    }
  }

  static async makeRequest(accessToken: string, path: string, method: string, body?: any, headers?: Record<string, string>): Promise<Response> {
    return fetch(`${SUPABASE_OAUTH_CONFIG.apiBaseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        ...headers,
      },
      body: body,
    });
  }

  /**
 * Get database context from a Supabase project
 */
  static async getDatabaseContext(projectRef: string, accessToken: string): Promise<any> {
    try {
      const response = await this.makeRequest(accessToken, `/projects/${projectRef}/database/context`, 'GET');
      const body = await response.json();

      const database = body.databases.find(db => db.name === "postgres");
      const schema = database?.schemas.find(schema => schema.name === "public");
      return schema;
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Failed to get database context: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Create a new Supabase project in user's organization
   */
  static async createCloudProject({ projectId, userId, params }:
    {
      projectId: string,
      userId: string,
      params: { name: string, region?: string }
    }): Promise<ProjectDatabaseBinding> {
    try {
      const client = await this.getClient(process.env.SUPABASE_MANAGEMENT_API_TOKEN);

      // Generate random password if not provided
      const dbPass = crypto.randomUUID().replace(/-/g, '');

      const newProject = await client.createProject({
        name: `${params.name}-${projectId.slice(0, 8)}`,
        organization_id: process.env.SUPABASE_PLATFORM_ORG_SLUG,
        region: (params.region || "us-east-1") as "us-east-1",
        db_pass: dbPass,
        plan: "free",
      }) as {
        id: string;
        "ref": string;
        "organization_id": string;
        "name": string;
        "region": string;
        "created_at": string;
      };

      const newProjectRef = newProject.ref;
      if (!newProject || !newProjectRef) {
        throw new Error("Failed to create Supabase project");
      }

      await this.waitForProjectReady(process.env.SUPABASE_MANAGEMENT_API_TOKEN, newProjectRef);

      // Get API keys
      const { publishableKey } = await this.getApiKeys(process.env.SUPABASE_MANAGEMENT_API_TOKEN, newProjectRef);
      if (!publishableKey) {
        throw new Error("Failed to get publishable key for Supabase project");
      }
      const supabaseUrl = `https://${newProjectRef}.supabase.co`;

      // Create binding in database
      const binding = await ProjectDatabaseBindingService.createBinding({
        projectId,
        provider: "supabase",
        supabaseConfig: {
          projectRef: newProjectRef,
          projectId: newProject.id,
          connectionId: null,
          supabaseUrl,
          publishableKey: publishableKey || undefined,
          isCloudDatabase: true,
        },
      });

      return binding
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Failed to create Supabase project: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Deploy a Supabase edge function
   */
  static async deployEdgeFunction({ accessToken, projectData, projectRef, functionName, functionBody }: {
    accessToken: string;
    projectData: Project;
    projectRef: string;
    functionName: string;
    functionBody: string;
  }): Promise<{
    success: boolean;
  }> {
    try {
      const client = await this.getClient(accessToken);

      // 1. Sync secrets if env content provided
      await this.syncSecretsForSupabaseEdgeFunction(client, projectData, projectRef);

      // 2. Deploy function (create or update)
      const formData = new FormData();

      formData.append('metadata', JSON.stringify({
        name: functionName,
        entrypoint_path: 'index.ts',
        verify_jwt: false,
      }));

      formData.append('file', Buffer.from(functionBody), {
        filename: 'index.ts',
        contentType: 'application/typescript',
      });

      const response = await this.makeRequest(accessToken, `/projects/${projectRef}/functions/deploy?slug=${functionName}`, 'POST', new Uint8Array((formData as FormData).getBuffer()), formData.getHeaders());

      if (!response.ok) {
        throw new Error(`Failed to deploy edge function: ${await response.text()}`);
      }
      return {
        success: true
      };
    } catch (error) {
      if (isSupabaseError(error)) {
        throw new Error(`Failed to deploy edge function: ${error.message}`);
      }
      throw error;
    }
  }

  static async syncSecretsForSupabaseEdgeFunction(client: SupabaseManagementAPI, projectData: Project, projectRef: string): Promise<void> {
    const sandbox = await getOrRecreateSandbox(projectData);
    // Read existing .env.local
    let envContent = '';
    try {
      envContent = await sandbox.readFile('.env.local');
    } catch (error) {
      console.log('📄 .env.local file does not exist, creating new one');
    }

    // Parse .env content
    const envVars = parse(envContent);

    const secrets = Object.entries(envVars).map(([name, value]) => ({ name, value }));
    if (secrets.length > 0) {
      await client.createSecrets(projectRef, secrets);
    }
  }

  /**
   * Get the Supabase URL for a project ref
   */
  static getSupabaseUrl(projectRef: string): string {
    return `https://${projectRef}.supabase.co`;
  }
}
