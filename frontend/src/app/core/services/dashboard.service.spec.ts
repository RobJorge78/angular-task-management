import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { DashboardService } from './dashboard.service';
import { DashboardSummary } from '../models/dashboard.model';

describe('DashboardService', () => {
  let service: DashboardService;
  let httpMock: HttpTestingController;

  const apiUrl = 'http://localhost:8080/api/dashboard/summary';

  const summary: DashboardSummary = {
    totalTasks: 10,
    completedTasks: 4,
    outstandingTasks: 6,
    overdueTasks: 2,
    completionPercentage: 40,
    todoTasks: 3,
    inProgressTasks: 3,
    lowPriorityTasks: 2,
    mediumPriorityTasks: 5,
    highPriorityTasks: 3,
    totalProjects: 0,
    projects: []
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(DashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create the service', () => {
    expect(service).toBeTruthy();
  });

  it('should retrieve dashboard statistics', () => {
    service.getSummary().subscribe(result => {
      expect(result).toEqual(summary);
    });

    const request = httpMock.expectOne(apiUrl);
    expect(request.request.method).toBe('GET');
    request.flush(summary);
  });

  it('should handle an empty dashboard', () => {
    const emptySummary: DashboardSummary = {
      totalTasks: 0,
      completedTasks: 0,
      outstandingTasks: 0,
      overdueTasks: 0,
      completionPercentage: 0,
      todoTasks: 0,
      inProgressTasks: 0,
      lowPriorityTasks: 0,
      mediumPriorityTasks: 0,
      highPriorityTasks: 0,
      totalProjects: 0,
      projects: []
    };

    service.getSummary().subscribe(result => {
      expect(result).toEqual(emptySummary);
    });

    httpMock.expectOne(apiUrl).flush(emptySummary);
  });

  it('should propagate unauthorized errors', () => {
    service.getSummary().subscribe({
      next: () => {
        throw new Error('Expected an unauthorized error');
      },
      error: error => expect(error.status).toBe(401)
    });

    httpMock.expectOne(apiUrl).flush(
      {},
      { status: 401, statusText: 'Unauthorized' }
    );
  });

  it('should propagate server errors', () => {
    service.getSummary().subscribe({
      next: () => {
        throw new Error('Expected a server error');
      },
      error: error => expect(error.status).toBe(500)
    });

    httpMock.expectOne(apiUrl).flush(
      {},
      { status: 500, statusText: 'Internal Server Error' }
    );
  });
});
