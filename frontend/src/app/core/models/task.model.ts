
export type TaskStatus =
  'TODO' | 'IN_PROGRESS' | 'COMPLETED';

export type TaskPriority =
  'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  projectId: number | null;
  projectName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRequest {
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  projectId: number | null;
}

export type TaskSortBy =
  'title' | 'createdAt' | 'updatedAt' | 'dueDate';

export type TaskSortDirection = 'asc' | 'desc';

export interface TaskSearchQuery {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: number;
  unassigned?: boolean;
  sortBy: TaskSortBy;
  direction: TaskSortDirection;
  page: number;
  size: number;
}

export interface TaskPage {
  content: Task[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}