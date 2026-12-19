
import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { of, throwError, Subject } from 'rxjs';

import { TaskList } from './task-list';
import { TaskService } from '../../../core/services/task.service';
import { ProjectService } from '../../../core/services/project.service';

import { Task, TaskPage } from '../../../core/models/task.model';
import { Project } from '../../../core/models/project.model';

describe('TaskList', () => {

  let component: TaskList;
  let fixture: ComponentFixture<TaskList>;

  const mockProject: Project = {
    id: 1,
    name: 'TaskFlow Portfolio',
    description: 'Full-stack application',
    totalTasks: 1,
    completedTasks: 0,
    completionPercentage: 0,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  const mockTask: Task = {
    id: 1,
    title: 'Test Angular Project',
    description: 'Testing task functionality',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-12-20',
    projectId: 1,
    projectName: 'TaskFlow Portfolio',
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  const mockPage: TaskPage = {
    content: [mockTask],
    page: 0,
    size: 10,
    totalElements: 1,
    totalPages: 1
  };

  const mockTaskService = {
    searchTasks: vi.fn(),
    getTaskById: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn()
  };

  const mockProjectService = {
    getAllProjects: vi.fn()
  };

  beforeEach(async () => {

    vi.resetAllMocks();

    mockTaskService.searchTasks.mockReturnValue(
      of(mockPage)
    );

    mockTaskService.getTaskById.mockReturnValue(
      of(mockTask)
    );

    mockTaskService.createTask.mockReturnValue(
      of(mockTask)
    );

    mockTaskService.updateTask.mockReturnValue(
      of({
        ...mockTask,
        status: 'COMPLETED'
      })
    );

    mockTaskService.deleteTask.mockReturnValue(
      of(undefined)
    );

    mockProjectService.getAllProjects.mockReturnValue(
      of([mockProject])
    );

    await TestBed.configureTestingModule({
      imports: [TaskList],
      providers: [
        {
          provide: TaskService,
          useValue: mockTaskService
        },
        {
          provide: ProjectService,
          useValue: mockProjectService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TaskList);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should use default server-side pagination on initialization', () => {

    expect(mockTaskService.searchTasks).toHaveBeenCalledWith({
      page: 0,
      size: 10,
      sortBy: 'createdAt',
      direction: 'desc'
    });

    expect(component.totalElements()).toBe(1);
    expect(component.pageIndex()).toBe(0);
    expect(component.pageSize()).toBe(10);
  });

  it('should apply combined filters and reset to the first page', () => {

    component.pageIndex.set(3);

    component.filterForm.patchValue({
      search: '  Angular  ',
      status: 'TODO',
      priority: 'HIGH',
      project: 1,
      sortBy: 'title',
      direction: 'asc'
    });

    component.applyFilters();

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith({
      search: 'Angular',
      status: 'TODO',
      priority: 'HIGH',
      projectId: 1,
      unassigned: false,
      sortBy: 'title',
      direction: 'asc',
      page: 0,
      size: 10
    });

    expect(component.pageIndex()).toBe(0);
    expect(component.hasActiveFilters()).toBe(true);
  });

  it('should filter tasks without a project assignment', () => {

    component.filterForm.patchValue({
      project: 'unassigned'
    });

    component.applyFilters();

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: undefined,
        unassigned: true
      })
    );
  });

  it('should clear filters and restore default sorting', () => {

    component.filterForm.patchValue({
      search: 'Angular',
      priority: 'HIGH',
      project: 1,
      sortBy: 'title',
      direction: 'asc'
    });

    component.applyFilters();
    component.clearFilters();

    expect(component.filterForm.getRawValue()).toEqual({
      search: '',
      status: '',
      priority: '',
      project: 'all',
      sortBy: 'createdAt',
      direction: 'desc'
    });

    expect(component.hasActiveFilters()).toBe(false);

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith({
      sortBy: 'createdAt',
      direction: 'desc',
      page: 0,
      size: 10
    });
  });

  it('should reject a search exceeding 200 characters', () => {

    mockTaskService.searchTasks.mockClear();

    component.filterForm.patchValue({
      search: 'a'.repeat(201)
    });

    component.applyFilters();

    expect(component.filterForm.invalid).toBe(true);
    expect(mockTaskService.searchTasks).not.toHaveBeenCalled();
  });

  it('should change page while preserving applied filters', () => {

    component.filterForm.patchValue({
      search: 'Angular',
      status: 'TODO'
    });

    component.applyFilters();

    // Draft changes must not affect pagination until applied.
    component.filterForm.patchValue({
      search: 'Different search'
    });

    mockTaskService.searchTasks.mockReturnValue(of({
      ...mockPage,
      page: 1,
      totalElements: 21,
      totalPages: 3
    }));

    component.onPageChange({
      pageIndex: 1,
      pageSize: 10,
      length: 21,
      previousPageIndex: 0
    });

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'Angular',
        status: 'TODO',
        page: 1,
        size: 10
      })
    );

    expect(component.pageIndex()).toBe(1);
    expect(component.totalElements()).toBe(21);
  });

  it('should reset pagination when the page size changes', () => {

    mockTaskService.searchTasks.mockReturnValue(of({
      ...mockPage,
      size: 25,
      totalElements: 50,
      totalPages: 2
    }));

    component.onPageChange({
      pageIndex: 1,
      pageSize: 25,
      length: 50,
      previousPageIndex: 2
    });

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 0,
        size: 25
      })
    );

    expect(component.pageIndex()).toBe(0);
    expect(component.pageSize()).toBe(25);
  });

  it('should recover when the requested page no longer exists', () => {

    mockTaskService.searchTasks
      .mockReturnValueOnce(of({
        content: [],
        page: 2,
        size: 10,
        totalElements: 11,
        totalPages: 2
      }))
      .mockReturnValueOnce(of({
        ...mockPage,
        page: 1,
        totalElements: 11,
        totalPages: 2
      }));

    component.onPageChange({
      pageIndex: 2,
      pageSize: 10,
      length: 21,
      previousPageIndex: 1
    });

    expect(mockTaskService.searchTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 1,
        size: 10
      })
    );

    expect(component.pageIndex()).toBe(1);
    expect(component.tasks()).toEqual([mockTask]);
  });

  it('should ignore outdated search responses', () => {

    const olderRequest = new Subject<TaskPage>();
    const newerRequest = new Subject<TaskPage>();

    mockTaskService.searchTasks
      .mockReturnValueOnce(olderRequest)
      .mockReturnValueOnce(newerRequest);

    component.loadTasks();
    component.loadTasks();

    newerRequest.next({
      ...mockPage,
      content: [{ ...mockTask, title: 'Latest result' }]
    });

    olderRequest.next(mockPage);

    expect(component.tasks()[0].title).toBe('Latest result');
    expect(component.loading()).toBe(false);

    newerRequest.complete();
    olderRequest.complete();
  });

  it('should create the component', () => {

    expect(component).toBeTruthy();

  });

  it('should load tasks on initialization', () => {

    expect(
      mockTaskService.searchTasks
    ).toHaveBeenCalled();

    expect(component.tasks()).toEqual([mockTask]);

    expect(component.loading()).toBe(false);

  });

  it('should load projects on initialization', () => {

    expect(
      mockProjectService.getAllProjects
    ).toHaveBeenCalled();

    expect(component.projects()).toEqual(
      [mockProject]
    );

    expect(component.projectsLoading()).toBe(false);

  });

  it('should reject an empty task title', () => {

    component.taskForm.patchValue({
      title: ''
    });

    expect(component.taskForm.invalid).toBe(true);

    component.saveTask();

    expect(
      mockTaskService.createTask
    ).not.toHaveBeenCalled();

  });

  it('should reject a whitespace-only title', () => {

    component.taskForm.patchValue({
      title: '   '
    });

    expect(component.taskForm.invalid).toBe(true);

  });

  it('should reject a title exceeding 150 characters', () => {

    component.taskForm.patchValue({
      title: 'a'.repeat(151)
    });

    expect(component.taskForm.invalid).toBe(true);

  });

  it('should reject a description exceeding 2000 characters', () => {

    component.taskForm.patchValue({
      title: 'Valid task',
      description: 'a'.repeat(2001)
    });

    expect(component.taskForm.invalid).toBe(true);

  });

  it('should create a valid task with a project', () => {

    component.taskForm.patchValue({
      title: 'Test Angular Project',
      description: 'Testing task functionality',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-20',
      projectId: 1
    });

    component.saveTask();

    expect(
      mockTaskService.createTask
    ).toHaveBeenCalledWith({
      title: 'Test Angular Project',
      description: 'Testing task functionality',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-20',
      projectId: 1
    });

    expect(component.success()).toBe(
      'Task created successfully.'
    );

    expect(component.saving()).toBe(false);

  });

  it('should create an unassigned task', () => {

    component.taskForm.patchValue({
      title: 'Unassigned task',
      projectId: null
    });

    component.saveTask();

    expect(
      mockTaskService.createTask
    ).toHaveBeenCalledWith({
      title: 'Unassigned task',
      description: null,
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: null,
      projectId: null
    });

  });

  it('should populate the form when editing a task', () => {

    component.editTask(mockTask);

    expect(component.editingTaskId()).toBe(1);

    expect(
      component.taskForm.getRawValue()
    ).toEqual({
      title: mockTask.title,
      description: mockTask.description,
      status: mockTask.status,
      priority: mockTask.priority,
      dueDate: mockTask.dueDate,
      projectId: mockTask.projectId
    });

  });

  it('should update a task while preserving its project', () => {

    component.editTask(mockTask);

    component.taskForm.patchValue({
      status: 'COMPLETED'
    });

    component.saveTask();

    expect(
      mockTaskService.updateTask
    ).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        status: 'COMPLETED',
        projectId: 1
      })
    );

    expect(component.success()).toBe(
      'Task updated successfully.'
    );

  });

  it('should remove a project assignment', () => {

    component.editTask(mockTask);

    component.taskForm.patchValue({
      projectId: null
    });

    component.saveTask();

    expect(
      mockTaskService.updateTask
    ).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        projectId: null
      })
    );

  });

  it('should delete a task after confirmation', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteTask(mockTask);

    expect(
      mockTaskService.deleteTask
    ).toHaveBeenCalledWith(1);

    expect(component.success()).toBe(
      'Task deleted successfully.'
    );

  });

  it('should cancel task deletion', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteTask(mockTask);

    expect(
      mockTaskService.deleteTask
    ).not.toHaveBeenCalled();

  });

  it('should reset the form to its initial values', () => {

    component.editTask(mockTask);

    component.resetForm();

    expect(component.editingTaskId()).toBeNull();

    expect(
      component.taskForm.getRawValue()
    ).toEqual({
      title: '',
      description: '',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: '',
      projectId: null
    });

    expect(component.taskForm.pristine).toBe(true);
    expect(component.taskForm.untouched).toBe(true);

  });

  it('should handle a task loading error', () => {

    mockTaskService.searchTasks.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.loadTasks();

    expect(component.error()).toBe(
      'Unable to load tasks. Please try again.'
    );

    expect(component.loading()).toBe(false);

  });

  it('should handle a task saving error', () => {

    mockTaskService.createTask.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.taskForm.patchValue({
      title: 'Valid task'
    });

    component.saveTask();

    expect(component.error()).toBe(
      'Unable to save task. Please try again.'
    );

    expect(component.saving()).toBe(false);

  });

  it('should handle a task deletion error', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    mockTaskService.deleteTask.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.deleteTask(mockTask);

    expect(component.error()).toBe(
      'Unable to delete task. Please try again.'
    );

  });

  it('should handle a project loading error', () => {

    mockProjectService.getAllProjects.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.loadProjects();

    expect(component.projectError()).toBe(
      'Unable to load projects. Please refresh and try again.'
    );

    expect(component.projectsLoading()).toBe(false);

  });

  it('should prevent saving when project loading fails', () => {

    mockProjectService.getAllProjects.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.loadProjects();

    component.taskForm.patchValue({
      title: 'Valid task'
    });

    component.saveTask();

    expect(
      mockTaskService.createTask
    ).not.toHaveBeenCalled();

  });

  it('should prevent saving while projects are loading', () => {

    component.projectsLoading.set(true);

    component.taskForm.patchValue({
      title: 'Valid task'
    });

    component.saveTask();

    expect(
      mockTaskService.createTask
    ).not.toHaveBeenCalled();

  });

  it('should refresh both tasks and projects', () => {

    mockTaskService.searchTasks.mockClear();
    mockProjectService.getAllProjects.mockClear();

    component.refreshData();

    expect(
      mockTaskService.searchTasks
    ).toHaveBeenCalledTimes(1);

    expect(
      mockProjectService.getAllProjects
    ).toHaveBeenCalledTimes(1);

  });

});
