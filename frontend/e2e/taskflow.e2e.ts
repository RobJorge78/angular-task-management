import {
  test,
  expect,
  type Page,
  type Locator,
  type APIRequestContext
} from '@playwright/test';

import { randomBytes, randomUUID } from 'node:crypto';

const API = 'http://localhost:8080/api';

interface TestUser {
  fullName: string;
  email: string;
  password: string;
}

interface RegisteredUser extends TestUser {
  accessToken: string;
}

function newUser(): TestUser {
  return {
    fullName: 'Playwright Test User',
    email: `e2e-${randomUUID()}@example.com`,
    password: `E2e!${randomBytes(16).toString('hex')}`
  };
}

function authorization(user: RegisteredUser) {
  return {
    Authorization: `Bearer ${user.accessToken}`
  };
}

async function registerViaApi(
  request: APIRequestContext
): Promise<RegisteredUser> {

  const user = newUser();

  const response = await request.post(`${API}/auth/register`, {
    data: user
  });

  expect(response.ok()).toBe(true);

  const body = await response.json();

  expect(body.accessToken).toBeTruthy();

  return {
    ...user,
    accessToken: body.accessToken
  };
}

async function loginViaUi(page: Page, user: TestUser) {

  await page.goto('/login');

  await page.getByLabel('Email', { exact: true }).fill(user.email);

  await page.getByLabel('Password', { exact: true })
    .fill(user.password);

  await page.getByRole('button', {
    name: 'Log in',
    exact: true
  }).click();

  await expect(page.getByRole('button', {
    name: 'Log out',
    exact: true
  })).toBeVisible();
}

async function createProjectViaApi(
  request: APIRequestContext,
  user: RegisteredUser,
  name: string
): Promise<{ id: number }> {

  const response = await request.post(`${API}/projects`, {
    headers: authorization(user),
    data: {
      name,
      description: 'Playwright project fixture'
    }
  });

  expect(response.status()).toBe(201);

  return await response.json();
}

interface TaskFixture {
  title: string;
  description?: string;
  status?: 'TODO' | 'IN_PROGRESS' | 'COMPLETED';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  projectId?: number | null;
}

async function createTaskViaApi(
  request: APIRequestContext,
  user: RegisteredUser,
  task: TaskFixture
): Promise<{ id: number }> {

  const response = await request.post(`${API}/tasks`, {
    headers: authorization(user),
    data: {
      description: 'Playwright task fixture',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: null,
      projectId: null,
      ...task
    }
  });

  expect(response.status()).toBe(201);

  return await response.json();
}

async function selectMatOption(
  page: Page,
  scope: Locator,
  control: string,
  option: string
) {

  await scope.locator(
    `mat-select[formcontrolname="${control}"]`
  ).click();

  await page.getByRole('option', {
    name: option,
    exact: true
  }).click();
}

function taskRows(page: Page) {
  return page.locator('tr.mat-mdc-row');
}

function taskRow(page: Page, title: string) {
  return taskRows(page).filter({
    has: page.getByText(title, { exact: true })
  });
}

test('register, reject invalid login, log in and log out',
  async ({ page }) => {

    const user = newUser();

    await page.goto('/register');

    await page.getByLabel('Full name', { exact: true })
      .fill(user.fullName);

    await page.getByLabel('Email', { exact: true })
      .fill(user.email);

    await page.getByLabel('Password', { exact: true })
      .fill(user.password);

    await page.getByLabel('Confirm password', { exact: true })
      .fill(user.password);

    await page.getByRole('button', {
      name: 'Create account',
      exact: true
    }).click();

    await expect(page).toHaveURL(/\/dashboard$/);

    const logout = page.getByRole('button', {
      name: 'Log out',
      exact: true
    });

    await expect(logout).toBeVisible();

    await logout.click();

    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Email', { exact: true })
      .fill(user.email);

    await page.getByLabel('Password', { exact: true })
      .fill('IncorrectPassword123!');

    await page.getByRole('button', {
      name: 'Log in',
      exact: true
    }).click();

    await expect(
      page.locator('.error-message[role="alert"]')
    ).toBeVisible();

    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Password', { exact: true })
      .fill(user.password);

    await page.getByRole('button', {
      name: 'Log in',
      exact: true
    }).click();

    await expect(logout).toBeVisible();

    await page.reload();

    // Authentication is intentionally stored in memory.
    await expect(page).toHaveURL(/\/login$/);
    await expect(logout).toHaveCount(0);

    await loginViaUi(page, user);

    await expect(logout).toBeVisible();

    await logout.click();

    await expect(page).toHaveURL(/\/login$/);
  }
);

test('protect routes and reject unauthenticated API access',
  async ({ page, request }) => {

    for (const route of ['/tasks', '/projects', '/dashboard']) {

      await page.goto(route);

      await expect(page).toHaveURL(/\/login$/);
    }

    const tasks = await request.get(`${API}/tasks`);

    expect(tasks.status()).toBe(401);

    const projects = await request.get(`${API}/projects`);

    expect(projects.status()).toBe(401);
  }
);

test('create, edit and delete a project',
  async ({ page, request }) => {

    const user = await registerViaApi(request);

    await loginViaUi(page, user);

    await page.getByRole('link', {
      name: 'Projects',
      exact: true
    }).click();

    const form = page.locator('mat-card.form-card');

    const name = 'E2E Portfolio Project';
    const updatedName = 'E2E Updated Portfolio Project';

    await form.getByLabel('Project name', { exact: true })
      .fill(name);

    await form.getByLabel('Description', { exact: true })
      .fill('Project created through Playwright');

    await form.getByRole('button', {
      name: 'Create Project',
      exact: true
    }).click();

    const project = page.locator('.project-card').filter({
      hasText: name
    });

    await expect(project).toBeVisible();

    await project.getByRole('button', {
      name: /Edit/i
    }).click();

    await form.getByLabel('Project name', { exact: true })
      .fill(updatedName);

    await form.getByRole('button', {
      name: 'Update Project',
      exact: true
    }).click();

    const updatedProject = page.locator('.project-card').filter({
      hasText: updatedName
    });

    await expect(updatedProject).toBeVisible();

    page.once('dialog', dialog => dialog.accept());

    await updatedProject.getByRole('button', {
      name: /Delete/i
    }).click();

    await expect(updatedProject).toHaveCount(0);

    await expect(
      page.getByText('No projects yet', { exact: true })
    ).toBeVisible();
  }
);

test('create, assign, update, complete and delete a task',
  async ({ page, request }) => {

    const user = await registerViaApi(request);

    const projectName = 'E2E Task Project';

    await createProjectViaApi(request, user, projectName);

    await loginViaUi(page, user);

    await page.getByRole('link', {
      name: 'Tasks',
      exact: true
    }).click();

    const form = page.locator('mat-card.form-card');

    const title = 'E2E Implement REST API';
    const updatedTitle = 'E2E Complete REST API';

    await form.getByLabel('Task title', { exact: true })
      .fill(title);

    await form.getByLabel('Description', { exact: true })
      .fill('Task created through the browser');

    await selectMatOption(page, form, 'priority', 'High');

    await selectMatOption(page, form, 'projectId', projectName);

    await form.getByRole('button', {
      name: 'Create Task',
      exact: true
    }).click();

    const createdTask = taskRow(page, title);

    await expect(createdTask).toBeVisible();
    await expect(createdTask).toContainText(projectName);
    await expect(createdTask).toContainText('To Do');
    await expect(createdTask).toContainText('High');

    await createdTask.getByRole('button', {
      name: 'Edit',
      exact: true
    }).click();

    await form.getByLabel('Task title', { exact: true })
      .fill(updatedTitle);

    await selectMatOption(page, form, 'status', 'Completed');

    await form.getByRole('button', {
      name: 'Update Task',
      exact: true
    }).click();

    const completedTask = taskRow(page, updatedTitle);

    await expect(completedTask).toBeVisible();
    await expect(completedTask).toContainText('Completed');

    await page.getByRole('link', {
      name: 'Projects',
      exact: true
    }).click();

    const projectCard = page.locator('.project-card').filter({
      hasText: projectName
    });

    await expect(projectCard)
      .toContainText('1 of 1 tasks completed');

    await page.getByRole('link', {
      name: 'Tasks',
      exact: true
    }).click();

    await expect(taskRow(page, updatedTitle)).toBeVisible();

    page.once('dialog', dialog => dialog.accept());

    await taskRow(page, updatedTitle).getByRole('button', {
      name: 'Delete',
      exact: true
    }).click();

    await expect(taskRow(page, updatedTitle)).toHaveCount(0);

    await expect(
      page.getByText('No tasks yet', { exact: true })
    ).toBeVisible();
  }
);

test('search, filter, sort and paginate tasks',
  async ({ page, request }) => {

    const user = await registerViaApi(request);

    const projectName = 'E2E Search Project';

    const project = await createProjectViaApi(
      request,
      user,
      projectName
    );

    const fixtures: TaskFixture[] = [
      {
        title: 'Alpha release',
        status: 'TODO',
        priority: 'HIGH',
        projectId: project.id
      },
      {
        title: 'Beta review',
        status: 'COMPLETED',
        priority: 'LOW'
      },
      {
        title: 'Charlie test',
        status: 'IN_PROGRESS',
        priority: 'MEDIUM'
      },
      {
        title: 'Delta planning',
        status: 'TODO',
        priority: 'MEDIUM'
      },
      {
        title: 'Echo documentation',
        status: 'COMPLETED',
        priority: 'HIGH'
      },
      {
        title: 'Foxtrot maintenance',
        priority: 'LOW'
      }
    ];

    for (const task of fixtures) {
      await createTaskViaApi(request, user, task);
    }

    await loginViaUi(page, user);

    await page.getByRole('link', {
      name: 'Tasks',
      exact: true
    }).click();

    await expect(taskRows(page)).toHaveCount(6);

    const filters = page.locator('form.task-filters');

    const search = filters.locator('input[formcontrolname="search"]');

    const apply = filters.getByRole('button', {
      name: 'Apply filters',
      exact: true
    });

    const clear = filters.getByRole('button', {
      name: 'Clear filters',
      exact: true
    });

    await search.fill('ALPHA');
    await apply.click();

    await expect(taskRows(page)).toHaveCount(1);
    await expect(taskRow(page, 'Alpha release')).toBeVisible();

    await search.fill('nonexistent-task-title');
    await apply.click();

    await expect(
      page.getByText('No matching tasks', { exact: true })
    ).toBeVisible();

    await clear.click();

    await expect(taskRows(page)).toHaveCount(6);

    await selectMatOption(page, filters, 'status', 'To Do');
    await selectMatOption(page, filters, 'priority', 'High');
    await selectMatOption(page, filters, 'project', projectName);

    await apply.click();

    await expect(taskRows(page)).toHaveCount(1);
    await expect(taskRow(page, 'Alpha release')).toBeVisible();

    await clear.click();

    await expect(taskRows(page)).toHaveCount(6);

    await selectMatOption(page, filters, 'sortBy', 'Title');
    await selectMatOption(page, filters, 'direction', 'Ascending');

    await apply.click();

    await expect(taskRows(page).first())
      .toContainText('Alpha release');

    await expect(taskRows(page).last())
      .toContainText('Foxtrot maintenance');

    const paginator = page.locator('mat-paginator');

    const pageSizeSelector = paginator.getByRole('combobox');

    await pageSizeSelector.focus();
    await pageSizeSelector.press('Enter');

    await expect(pageSizeSelector)
      .toHaveAttribute('aria-expanded', 'true');

    await page.getByRole('option', {
      name: '5',
      exact: true
    }).click();

    await expect(taskRows(page)).toHaveCount(5);

    await expect(taskRows(page).last())
      .toContainText('Echo documentation');

    await paginator.getByRole('button', {
      name: 'Next page',
      exact: true
    }).click();

    await expect(taskRows(page)).toHaveCount(1);

    await expect(taskRows(page).first())
      .toContainText('Foxtrot maintenance');

    await paginator.getByRole('button', {
      name: 'Previous page',
      exact: true
    }).click();

    await expect(taskRows(page)).toHaveCount(5);

    await expect(taskRows(page).first())
      .toContainText('Alpha release');
  }
);

test('prevent one user from accessing another users private data',
  async ({ page, request }) => {

    const owner = await registerViaApi(request);
    const other = await registerViaApi(request);

    const project = await createProjectViaApi(
      request,
      owner,
      'Private owner project'
    );

    const task = await createTaskViaApi(request, owner, {
      title: 'Private owner task',
      projectId: project.id
    });

    await loginViaUi(page, other);

    await page.getByRole('link', {
      name: 'Tasks',
      exact: true
    }).click();

    await expect(
      page.getByText('No tasks yet', { exact: true })
    ).toBeVisible();

    await expect(taskRow(page, 'Private owner task')).toHaveCount(0);

    await page.getByRole('link', {
      name: 'Projects',
      exact: true
    }).click();

    await expect(
      page.getByText('No projects yet', { exact: true })
    ).toBeVisible();

    const headers = authorization(other);

    const readTask = await request.get(`${API}/tasks/${task.id}`, {
      headers
    });

    expect(readTask.status()).toBe(404);

    const readProject = await request.get(
      `${API}/projects/${project.id}`,
      { headers }
    );

    expect(readProject.status()).toBe(404);

    const updateTask = await request.put(`${API}/tasks/${task.id}`, {
      headers,
      data: {
        title: 'Unauthorized modification',
        status: 'TODO',
        priority: 'HIGH'
      }
    });

    expect(updateTask.status()).toBe(404);

    const deleteTask = await request.delete(
      `${API}/tasks/${task.id}`,
      { headers }
    );

    expect(deleteTask.status()).toBe(404);

    const assignProject = await request.post(`${API}/tasks`, {
      headers,
      data: {
        title: 'Unauthorized assignment',
        status: 'TODO',
        priority: 'MEDIUM',
        projectId: project.id
      }
    });

    expect(assignProject.status()).toBe(404);

    const searchResults = await request.get(
      `${API}/tasks/search?search=Private`,
      { headers }
    );

    expect(searchResults.ok()).toBe(true);

    const searchBody = await searchResults.json();

    expect(searchBody.totalElements).toBe(0);

    // Confirm unauthorized attempts did not change the owner's task.
    const ownerTask = await request.get(`${API}/tasks/${task.id}`, {
      headers: authorization(owner)
    });

    expect(ownerTask.ok()).toBe(true);
    expect((await ownerTask.json()).title).toBe('Private owner task');
  }
);