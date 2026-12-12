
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

import { ProjectService } from './project.service';

import {
  Project,
  ProjectRequest
} from '../models/project.model';

describe('ProjectService', () => {

  let service: ProjectService;
  let httpTesting: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api/projects';

  const mockRequest: ProjectRequest = {
    name: 'TaskFlow Portfolio',
    description: 'Full-stack project management application'
  };

  const mockProject: Project = {
    id: 1,
    ...mockRequest,
    totalTasks: 4,
    completedTasks: 2,
    completionPercentage: 50,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  beforeEach(() => {

    TestBed.configureTestingModule({
      providers: [
        ProjectService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(ProjectService);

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

  it('should retrieve all projects', () => {

    service.getAllProjects().subscribe(projects => {
      expect(projects).toEqual([mockProject]);
    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('GET');

    request.flush([mockProject]);

  });

  it('should retrieve an empty project list', () => {

    service.getAllProjects().subscribe(projects => {
      expect(projects).toEqual([]);
    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('GET');

    request.flush([]);

  });

  it('should retrieve a project by ID', () => {

    service.getProjectById(1).subscribe(project => {
      expect(project).toEqual(mockProject);
    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('GET');

    request.flush(mockProject);

  });

  it('should create a project', () => {

    const newProject: Project = {
      ...mockProject,
      totalTasks: 0,
      completedTasks: 0,
      completionPercentage: 0
    };

    service.createProject(mockRequest).subscribe(project => {

      expect(project).toEqual(newProject);
      expect(project.completionPercentage).toBe(0);

    });

    const request = httpTesting.expectOne(apiUrl);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(mockRequest);

    request.flush(newProject, {
      status: 201,
      statusText: 'Created'
    });

  });

  it('should update a project', () => {

    const updatedRequest: ProjectRequest = {
      name: 'Updated TaskFlow Portfolio',
      description: 'Updated project description'
    };

    const updatedProject: Project = {
      ...mockProject,
      ...updatedRequest
    };

    service.updateProject(1, updatedRequest)
      .subscribe(project => {

        expect(project.name).toBe(
          'Updated TaskFlow Portfolio'
        );

        expect(project.totalTasks).toBe(4);
        expect(project.completionPercentage).toBe(50);

      });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    expect(request.request.method).toBe('PUT');

    expect(request.request.body).toEqual(
      updatedRequest
    );

    request.flush(updatedProject);

  });

  it('should delete a project', () => {

    let completed = false;

    service.deleteProject(1).subscribe({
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

  it('should retrieve project completion statistics', () => {

    service.getProjectById(1).subscribe(project => {

      expect(project.totalTasks).toBe(4);
      expect(project.completedTasks).toBe(2);
      expect(project.completionPercentage).toBe(50);

    });

    const request = httpTesting.expectOne(
      `${apiUrl}/1`
    );

    request.flush(mockProject);

  });

  it('should handle a project not found error', () => {

    service.getProjectById(999).subscribe({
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
      { message: 'Project not found' },
      {
        status: 404,
        statusText: 'Not Found'
      }
    );

  });

  it('should handle a project validation error', () => {

    const invalidRequest: ProjectRequest = {
      name: '',
      description: 'Invalid project'
    };

    service.createProject(invalidRequest).subscribe({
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

  it('should handle a server error', () => {

    service.getAllProjects().subscribe({
      next: () => {
        throw new Error('Expected a 500 error');
      },
      error: error => {
        expect(error.status).toBe(500);
      }
    });

    const request = httpTesting.expectOne(apiUrl);

    request.flush(
      { message: 'Internal server error' },
      {
        status: 500,
        statusText: 'Internal Server Error'
      }
    );

  });

});
