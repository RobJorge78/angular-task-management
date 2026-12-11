
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { TaskList } from './task-list';
import { TaskService } from '../../../core/services/task.service';
import { Task } from '../../../core/models/task.model';

describe('TaskList', () => {

  let component: TaskList;
  let fixture: ComponentFixture<TaskList>;

  const mockTask: Task = {
    id: 1,
    title: 'Test Angular Project',
    description: 'Testing task functionality',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-12-20',
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  const mockTaskService = {
    getAllTasks: vi.fn(),
    getTaskById: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn()
  };

  beforeEach(async () => {

    vi.resetAllMocks();

    mockTaskService.getAllTasks.mockReturnValue(of([mockTask]));
    mockTaskService.getTaskById.mockReturnValue(of(mockTask));
    mockTaskService.createTask.mockReturnValue(of(mockTask));
    mockTaskService.updateTask.mockReturnValue(of(mockTask));
    mockTaskService.deleteTask.mockReturnValue(of(undefined));

    await TestBed.configureTestingModule({
      imports: [TaskList],
      providers: [
        {
          provide: TaskService,
          useValue: mockTaskService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TaskList);
    component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should retrieve tasks on initialization', () => {
    expect(mockTaskService.getAllTasks).toHaveBeenCalled();
    expect(component.tasks()).toEqual([mockTask]);
    expect(component.loading()).toBe(false);
  });

  it('should reject an empty task title', () => {
    component.taskForm.controls.title.setValue('');

    expect(component.taskForm.invalid).toBe(true);

    component.saveTask();

    expect(mockTaskService.createTask).not.toHaveBeenCalled();
  });

  it('should reject a title containing only whitespace', () => {
    component.taskForm.controls.title.setValue('   ');

    expect(component.taskForm.invalid).toBe(true);
  });

  it('should reject a title exceeding 150 characters', () => {
    component.taskForm.controls.title.setValue('a'.repeat(151));

    expect(component.taskForm.controls.title.hasError('maxlength'))
      .toBe(true);
  });

  it('should reject a description exceeding 2000 characters', () => {
    component.taskForm.controls.description.setValue('a'.repeat(2001));

    expect(component.taskForm.controls.description.hasError('maxlength'))
      .toBe(true);
  });

  it('should create a valid task', () => {
    component.taskForm.patchValue({
      title: 'Test Angular Project',
      description: 'Testing task functionality',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-20'
    });

    component.saveTask();

    expect(mockTaskService.createTask).toHaveBeenCalledWith({
      title: 'Test Angular Project',
      description: 'Testing task functionality',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-20'
    });

    expect(component.success()).toBe('Task created successfully.');
    expect(component.saving()).toBe(false);
  });

  it('should populate the form when editing a task', () => {
    component.editTask(mockTask);

    expect(component.editingTaskId()).toBe(1);
    expect(component.taskForm.controls.title.value)
      .toBe(mockTask.title);
    expect(component.taskForm.controls.priority.value)
      .toBe('HIGH');
  });

  it('should update an existing task', () => {
    component.editTask(mockTask);

    component.taskForm.controls.status.setValue('COMPLETED');

    component.saveTask();

    expect(mockTaskService.updateTask).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        status: 'COMPLETED'
      })
    );

    expect(component.success()).toBe('Task updated successfully.');
    expect(component.editingTaskId()).toBeNull();
  });

  it('should delete a task after confirmation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteTask(mockTask);

    expect(mockTaskService.deleteTask).toHaveBeenCalledWith(1);
    expect(component.success()).toBe('Task deleted successfully.');
  });

  it('should not delete a task when confirmation is cancelled', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteTask(mockTask);

    expect(mockTaskService.deleteTask).not.toHaveBeenCalled();
  });

  it('should reset the form', () => {
    component.editTask(mockTask);
    component.resetForm();

    expect(component.editingTaskId()).toBeNull();
    expect(component.taskForm.controls.title.value).toBe('');
    expect(component.taskForm.controls.status.value).toBe('TODO');
    expect(component.taskForm.controls.priority.value).toBe('MEDIUM');
  });

  it('should display an error when task retrieval fails', () => {
    mockTaskService.getAllTasks.mockReturnValue(
      throwError(() => new Error('Connection failed'))
    );

    component.loadTasks();

    expect(component.error())
      .toBe('Unable to load tasks. Please try again.');

    expect(component.loading()).toBe(false);
  });

  it('should display an error when saving fails', () => {
    mockTaskService.createTask.mockReturnValue(
      throwError(() => new Error('Save failed'))
    );

    component.taskForm.controls.title.setValue('Valid task');

    component.saveTask();

    expect(component.error())
      .toBe('Unable to save task. Please try again.');

    expect(component.saving()).toBe(false);
  });

  it('should display an error when deletion fails', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    mockTaskService.deleteTask.mockReturnValue(
      throwError(() => new Error('Delete failed'))
    );

    component.deleteTask(mockTask);

    expect(component.error())
      .toBe('Unable to delete task. Please try again.');
  });
});
