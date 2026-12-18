import { Project } from './project.model';

export interface DashboardSummary {
  totalTasks: number;
  completedTasks: number;
  outstandingTasks: number;
  overdueTasks: number;
  completionPercentage: number;
  todoTasks: number;
  inProgressTasks: number;
  lowPriorityTasks: number;
  mediumPriorityTasks: number;
  highPriorityTasks: number;
  totalProjects: number;
  projects: Project[];
}
