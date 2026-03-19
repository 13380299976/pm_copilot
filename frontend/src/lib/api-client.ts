import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const RESOLVED_BASE_URL = API_BASE_URL ? `${API_BASE_URL}/api/v1` : '/api/v1';

export const apiClient = axios.create({
  baseURL: RESOLVED_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Project types
export interface Project {
  id: string;
  name: string;
  description?: string;
  status: 'draft' | 'active' | 'paused' | 'completed' | 'archived';
  baseline_start?: string;
  baseline_end?: string;
  budget?: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string;
  baseline_start?: string;
  baseline_end?: string;
  budget?: number;
}

export interface Task {
  id: string;
  plan_version_id: string;
  name: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'blocked' | 'done';
  start_date?: string;
  end_date?: string;
  duration_days?: number;
  percent_complete: number;
  is_milestone: boolean;
  sort_order: number;
}

export interface PlanVersion {
  id: string;
  project_id: string;
  version_no: number;
  title: string;
  status: 'draft' | 'published' | 'superseded';
  generated_by: string;
  created_at: string;
}

export interface GanttTask {
  id: string;
  name: string;
  start?: string;
  end?: string;
  duration_days?: number;
  progress: number;
  dependencies: string[];
}

// API functions
export const projectApi = {
  list: () => apiClient.get<{ items: Project[]; total: number }>('/projects'),
  get: (id: string) => apiClient.get<Project>(`/projects/${id}`),
  create: (data: ProjectCreate) => apiClient.post<Project>('/projects', data),
  update: (id: string, data: Partial<ProjectCreate>) => apiClient.patch<Project>(`/projects/${id}`, data),
  delete: (id: string) => apiClient.delete(`/projects/${id}`),
};

export const planVersionApi = {
  list: (projectId: string) => apiClient.get<{ items: PlanVersion[]; total: number }>(`/projects/${projectId}/plan-versions`),
  get: (projectId: string, versionId: string) => apiClient.get<PlanVersion>(`/projects/${projectId}/plan-versions/${versionId}`),
  create: (projectId: string, data: { title: string }) => apiClient.post<PlanVersion>(`/projects/${projectId}/plan-versions`, data),
  publish: (projectId: string, versionId: string) => apiClient.post<PlanVersion>(`/projects/${projectId}/plan-versions/${versionId}/publish`),
};

export const taskApi = {
  list: (planVersionId: string) => apiClient.get<{ items: Task[]; total: number }>(`/plan-versions/${planVersionId}/tasks`),
  create: (planVersionId: string, data: Partial<Task>) => apiClient.post<Task>(`/plan-versions/${planVersionId}/tasks`, data),
  update: (planVersionId: string, taskId: string, data: Partial<Task>) => apiClient.patch<Task>(`/plan-versions/${planVersionId}/tasks/${taskId}`, data),
  delete: (planVersionId: string, taskId: string) => apiClient.delete(`/plan-versions/${planVersionId}/tasks/${taskId}`),
};

export const ganttApi = {
  getData: (planVersionId: string) => apiClient.get<{ tasks: GanttTask[] }>(`/plan-versions/${planVersionId}/gantt`),
  export: (planVersionId: string, format: string) => apiClient.post(`/plan-versions/${planVersionId}/gantt/export`, { format }),
};

export const copilotApi = {
  chat: (message: string, sessionId?: string) => apiClient.post('/copilot/chat', { message, session_id: sessionId }),
  chatV2: (message: string, options: {
    project_id?: string;
    context?: string;
    action_type?: string;
    project_info?: any;
    plan_version_id?: string;
  }) => apiClient.post('/copilot/chat-v2', { message, ...options }),
  generatePlan: (projectBrief: string) => apiClient.post('/copilot/generate-plan', { project_brief: projectBrief }),
  generateStructuredPlan: (context: string) => apiClient.post('/copilot/generate-structured-plan', { context }),
  analyzeRisks: (projectId: string, projectDescription?: string) => 
    apiClient.post('/copilot/analyze-risks', { project_id: projectId, project_description: projectDescription || '' }),
  estimateResource: (projectId: string, taskScope: string) => 
    apiClient.post('/copilot/estimate-resource', { project_id: projectId, task_scope: taskScope }),
  getContextSummary: (projectId: string) => apiClient.get(`/copilot/context-summary/${projectId}`),
};
