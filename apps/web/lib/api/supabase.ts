import { DBProject } from '@/types/chat';
import { APIResponse, fetcher } from '../callApi';
import type {
  OrganizationWithProjects,
  SupabaseOrganization,
} from '@/types/supabase';

// List connected Supabase organizations (without projects)
export const listConnectedOrganizations = async (): Promise<APIResponse<{
  connected: boolean;
  organizations: SupabaseOrganization[];
}>> => {
  return await fetcher(`/supabase/connected-organizations`);
};

// List Supabase projects from connected account
export const listSupabaseOrgWithProjects = async (): Promise<APIResponse<{
  connected: boolean;
  organizations: OrganizationWithProjects[];
}>> => {
  return await fetcher(`/supabase/projects`);
};

// Get OAuth URL to initiate connection
export const getSupabaseConnectUrl = async (redirectTo?: string): Promise<APIResponse<{ url: string }>> => {
  return await fetcher(`/supabase/connect?redirectTo=${encodeURIComponent(redirectTo || '/')}`);
};

// Select existing Supabase project
export const selectSupabaseProject = async (
  projectId: string,
  supabaseRef: string,
  organizationId: string
): Promise<APIResponse<{ project: DBProject }>> => {
  return await fetcher(`/supabase/connect-project/${projectId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectRef: supabaseRef, organizationId: organizationId }),
  });
};

// Initialize project after database setup
export const initializeProject = async (
  projectId: string,
  params: { needsAuth?: boolean, needsDatabase?: boolean }
): Promise<APIResponse<{ initialized: boolean }>> => {
  return await fetcher(`/projects/initialize/${projectId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

};

// Disconnect Supabase from project
export const disconnectSupabase = async (): Promise<APIResponse<{ disconnected: boolean }>> => {
  return await fetcher(`/supabase/disconnect`, { method: 'POST' });
};

// Create cloud-managed Supabase project
export const createCloudSupabaseProject = async (
  projectId: string,
): Promise<APIResponse<{ project: DBProject }>> => {
  return await fetcher(`/supabase/create-cloud/${projectId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
};


