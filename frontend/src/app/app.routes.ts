
import { Routes } from '@angular/router';

import { TaskList } from './features/tasks/task-list/task-list';
import { ProjectList } from './features/projects/project-list/project-list';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';

import {
  authGuard,
  guestGuard
} from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'tasks',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard]
  },
  {
    path: 'register',
    component: Register,
    canActivate: [guestGuard]
  },
  {
    path: 'tasks',
    component: TaskList,
    canActivate: [authGuard]
  },
  {
    path: 'projects',
    component: ProjectList,
    canActivate: [authGuard]
  },
  {
    path: '**',
    redirectTo: 'tasks'
  }
];
