export interface SupabaseOrganization {
  id: string;
  organizationId: string
  organizationName: string;
}

export interface SupabaseProject {
  id: string;
  ref: string;
  name: string;
  organization_id: string;
  region: string;
  created_at: string;
  status: string;
}

export interface OrganizationWithProjects {
  organization: SupabaseOrganization;
  projects: SupabaseProject[];
}
