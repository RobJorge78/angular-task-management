
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { TaskService } from './task.service';
import { Task, TaskRequest } from '../models/task.model';

describe('TaskService', () => {

  let service: TaskService;
  let httpMock: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api/tasks';

  const mockRequest: TaskRequest = {
    title: 'Test Angular Project',
    description: 'Testing HTTP requests',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-12-20'
  };

  const mockTask: Task = {
    id: 1,
    ...mockRequest,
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
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the service', () => {
    expect(service).toBeTruthy();
  });

  it('should retrieve all tasks using GET', () => {
    service.getAllTasks().subscribe(tasks => {
      expect(tasks).toEqual([mockTask]);
    });

    const request = httpMock.expectOne(apiUrl);

    expect(request.request.method).toBe('GET');

    request.flush([mockTask]);
  });

  it('should retrieve a specific task using GET', () => {
    service.getTaskById(1).subscribe(task => {
      expect(task).toEqual(mockTask);
    });

    const request = httpMock.expectOne(`${apiUrl}/1`);

    expect(request.request.method).toBe('GET');

    request.flush(mockTask);
  });

  it('should create a task using POST', () => {
    service.createTask(mockRequest).subscribe(task => {
      expect(task).toEqual(mockTask);
    });

    const request = httpMock.expectOne(apiUrl);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(mockRequest);

    request.flush(mockTask);
  });

  it('should update a task using PUT', () => {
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
    });

    const request = httpMock.expectOne(`${apiUrl}/1`);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(updatedRequest);

    request.flush(updatedTask);
  });

  it('should delete a task using DELETE', () => {
    service.deleteTask(1).subscribe();

    const request = httpMock.expectOne(`${apiUrl}/1`);

    expect(request.request.method).toBe('DELETE');

    request.flush(null, {
      status: 204,
      statusText: 'No Content'
    });
  });

  it('should handle an HTTP 404 error', () => {
    service.getTaskById(999).subscribe({
      next: () => {
        throw new Error('Expected an HTTP error');
      },
      error: error => {
        expect(error.status).toBe(404);
      }
    });

    const request = httpMock.expectOne(`${apiUrl}/999`);

    request.flush(
      { message: 'Task not found' },
      {
        status: 404,
        statusText: 'Not Found'
      }
    );
  });

  it('should handle an HTTP 400 validation error', () => {
    const invalidRequest: TaskRequest = {
      ...mockRequest,
      title: ''
    };

    service.createTask(invalidRequest).subscribe({
      next: () => {
        throw new Error('Expected a validation error');
      },
      error: error => {
        expect(error.status).toBe(400);
      }
    });

    const request = httpMock.expectOne(apiUrl);

    request.flush(
      { message: 'Title is required' },
      {
        status: 400,
        statusText: 'Bad Request'
      }
    );
  });
});

