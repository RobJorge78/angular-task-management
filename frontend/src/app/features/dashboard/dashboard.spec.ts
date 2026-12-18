import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { Dashboard } from './dashboard';
import { DashboardService } from '../../core/services/dashboard.service';
import { DashboardSummary } from '../../core/models/dashboard.model';

describe('Dashboard', () => {

  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  const mockDashboardService = {
    getSummary: vi.fn()
  };

  const mockSummary: DashboardSummary = {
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
    totalProjects: 1,
    projects: [
      {
        id: 1,
        name: 'Portfolio Project',
        description: 'Dashboard test project',
        totalTasks: 5,
        completedTasks: 2,
        completionPercentage: 40,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z'
      }
    ]
  };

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

  beforeEach(async () => {

    vi.clearAllMocks();

    mockDashboardService.getSummary.mockReturnValue(
      of(mockSummary)
    );

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        {
          provide: DashboardService,
          useValue: mockDashboardService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
  });

  it('should create the dashboard', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should load statistics on initialization', () => {
    fixture.detectChanges();

    expect(mockDashboardService.getSummary)
      .toHaveBeenCalledTimes(1);

    expect(component.summary()).toEqual(mockSummary);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('');
  });

  it('should display task statistics', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const cards = element.querySelectorAll('.statistic-card');

    expect(cards.length).toBe(4);
    expect(cards[0].textContent).toContain('10');
    expect(cards[1].textContent).toContain('4');
    expect(cards[2].textContent).toContain('6');
    expect(cards[3].textContent).toContain('2');
  });

  it('should display overall completion', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('40%');
    expect(element.textContent)
      .toContain('4 of 10 tasks completed');
  });

  it('should display project progress', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent)
      .toContain('Portfolio Project');

    expect(element.textContent)
      .toContain('2 of 5 tasks completed');
  });

  it('should display empty dashboard states', () => {

    mockDashboardService.getSummary.mockReturnValue(
      of(emptySummary)
    );

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('No tasks yet');
    expect(element.textContent).toContain('No projects yet.');
  });

  it('should display a loading state', () => {

    const pending = new Subject<DashboardSummary>();

    mockDashboardService.getSummary.mockReturnValue(pending);

    fixture.detectChanges();

    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain('Loading dashboard...');

    pending.next(mockSummary);
    pending.complete();

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.summary()).toEqual(mockSummary);
  });

  it('should prevent duplicate requests while loading', () => {

    const pending = new Subject<DashboardSummary>();

    mockDashboardService.getSummary.mockReturnValue(pending);

    fixture.detectChanges();

    component.loadSummary();
    component.loadSummary();

    expect(mockDashboardService.getSummary)
      .toHaveBeenCalledTimes(1);

    pending.next(mockSummary);
    pending.complete();
  });

  it('should handle dashboard loading errors', () => {

    mockDashboardService.getSummary.mockReturnValue(
      throwError(() => new Error('Server error'))
    );

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.summary()).toBeNull();

    expect(component.error()).toBe(
      'Unable to load dashboard statistics. Please try again.'
    );

    expect(fixture.nativeElement.textContent)
      .toContain('Try again');
  });

  it('should recover after a failed request', () => {

    mockDashboardService.getSummary.mockReturnValue(
      throwError(() => new Error('Server error'))
    );

    fixture.detectChanges();

    mockDashboardService.getSummary.mockReturnValue(
      of(mockSummary)
    );

    component.loadSummary();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.summary()).toEqual(mockSummary);
    expect(component.loading()).toBe(false);
  });

  it('should refresh dashboard statistics', () => {

    fixture.detectChanges();

    const updatedSummary = {
      ...mockSummary,
      completedTasks: 5,
      outstandingTasks: 5,
      completionPercentage: 50
    };

    mockDashboardService.getSummary.mockReturnValue(
      of(updatedSummary)
    );

    component.loadSummary();
    fixture.detectChanges();

    expect(mockDashboardService.getSummary)
      .toHaveBeenCalledTimes(2);

    expect(component.summary()).toEqual(updatedSummary);
  });

  it('should calculate distribution percentages', () => {
    expect(component.percentage(3, 10)).toBe(30);
    expect(component.percentage(5, 10)).toBe(50);
    expect(component.percentage(10, 10)).toBe(100);
  });

  it('should avoid division by zero', () => {
    expect(component.percentage(0, 0)).toBe(0);
  });

  it('should unsubscribe when the component is destroyed', () => {

    const pending = new Subject<DashboardSummary>();

    mockDashboardService.getSummary.mockReturnValue(pending);

    fixture.detectChanges();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });
});
