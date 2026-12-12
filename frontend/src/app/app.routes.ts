
import { Routes } from '@angular/router';

import { TaskList } from './features/tasks/task-list/task-list';
import { ProjectList } from './features/projects/project-list/project-list';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'tasks',
    pathMatch: 'full'
  },
  {
    path: 'tasks',
    component: TaskList
  },
  {
    path: 'projects',
    component: ProjectList
  },
  {
    path: '**',
    redirectTo: 'tasks'
  }
];
