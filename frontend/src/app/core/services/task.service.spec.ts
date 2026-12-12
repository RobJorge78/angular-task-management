
import { TestBed } from '@angular/core/testing';

import {
  provideHttpClient
} from '@angular/common/http';

import {
  provideHttpClientTesting,
  HttpTestingController
} from '@angular/common/http/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from 'vitest';

import { TaskService } from './task.service';

import {
  Task,
  TaskRequest
} from '../models/task.model';

describe('TaskService', () => {

  let service: TaskService;
  let httpTesting: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api/tasks';

  const mockRequest: TaskRequest = {
    title: 'Test Angular Project',
    description: 'Testing task functionality',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-12-20',
    projectId: 1
  };

  const mockTask: Task = {
    id: 1,
    ...mockRequest,
    projectName: 'TaskFlow Portfolio',
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  beforeEach(() => {

    TestBed.configureTestingModule({
      providers: [
        TaskService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(TaskService);

    httpTesting = TestBed.inject(
      HttpTestingController
    );
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should create the service', () => {

    expect(service).toBeTruthy();

  });

  it('should retrieve all tasks', () => {

    service.getAllTasks().subscribe(tasks => {
      expect(tasks).toEqual([mockTask]);
    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('GET');

    request.flush([mockTask]);

  });

  it('should retrieve a task by ID', () => {

    service.getTaskById(1).subscribe(task => {
      expect(task).toEqual(mockTask);
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('GET');

    request.flush(mockTask);

  });

  it('should create a task with a project assignment', () => {

    service.createTask(mockRequest).subscribe(task => {
      expect(task).toEqual(mockTask);
      expect(task.projectId).toBe(1);
      expect(task.projectName).toBe('TaskFlow Portfolio');
    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(mockRequest);

    request.flush(mockTask);

  });

  it('should create an unassigned task', () => {

    const unassignedRequest: TaskRequest = {
      ...mockRequest,
      projectId: null
    };

    const unassignedTask: Task = {
      ...mockTask,
      projectId: null,
      projectName: null
    };

    service.createTask(unassignedRequest).subscribe(task => {
      expect(task.projectId).toBeNull();
      expect(task.projectName).toBeNull();
    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(
      unassignedRequest
    );

    request.flush(unassignedTask);

  });

  it('should update a task', () => {

    const updatedRequest: TaskRequest = {
      ...mockRequest,
      status: 'COMPLETED'
    };

    const updatedTask: Task = {
      ...mockTask,
      status: 'COMPLETED'
    };

    service.updateTask(1, updatedRequest).subscribe(task => {
      expect(task.status).toBe('COMPLETED');
      expect(task.projectId).toBe(1);
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('PUT');

    expect(request.request.body).toEqual(
      updatedRequest
    );

    request.flush(updatedTask);

  });

  it('should remove an existing project assignment', () => {

    const updatedRequest: TaskRequest = {
      ...mockRequest,
      projectId: null
    };

    const updatedTask: Task = {
      ...mockTask,
      projectId: null,
      projectName: null
    };

    service.updateTask(1, updatedRequest).subscribe(task => {
      expect(task.projectId).toBeNull();
      expect(task.projectName).toBeNull();
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('PUT');

    expect(request.request.body).toEqual(
      updatedRequest
    );

    request.flush(updatedTask);

  });

  it('should delete a task', () => {

    let completed = false;

    service.deleteTask(1).subscribe({
      complete: () => {
        completed = true;
      }
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('DELETE');

    request.flush(null, {
      status: 204,
      statusText: 'No Content'
    });

    expect(completed).toBe(true);

  });

  it('should handle a task not found error', () => {

    service.getTaskById(999).subscribe({
      next: () => {
        throw new Error('Expected a 404 error');
      },
      error: error => {
        expect(error.status).toBe(404);
      }
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/999`
    );

    request.flush(
      { message: 'Task not found' },
      {
        status: 404,
        statusText: 'Not Found'
      }
    );

  });

  it('should handle a validation error', () => {

    const invalidRequest: TaskRequest = {
      ...mockRequest,
      title: ''
    };

    service.createTask(invalidRequest).subscribe({
      next: () => {
        throw new Error('Expected a 400 error');
      },
      error: error => {
        expect(error.status).toBe(400);
      }
    });

    const request = httpTesting.expectOne(apiUrl);

    request.flush(
      { message: 'Validation failed' },
      {
        status: 400,
        statusText: 'Bad Request'
      }
    );

  });

  it('should handle a nonexistent project assignment', () => {

    const invalidRequest: TaskRequest = {
      ...mockRequest,
      projectId: 999999
    };

    service.createTask(invalidRequest).subscribe({
      next: () => {
        throw new Error('Expected a 404 error');
      },
      error: error => {
        expect(error.status).toBe(404);
      }
    });

    const request = httpTesting.expectOne(apiUrl);

    request.flush(
      { message: 'Project not found' },
      {
        status: 404,
        statusText: 'Not Found'
      }
    );

  });

});
