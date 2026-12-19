
import {
  Component,
  OnInit,
  ViewChild,
  inject,
  signal,
  computed,
  DestroyRef
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroupDirective,
  Validators
} from '@angular/forms';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, Subscription, switchMap } from 'rxjs';

import {
  Task,
  TaskRequest,
  TaskStatus,
  TaskPriority,
  TaskSearchQuery,
  TaskSortBy,
  TaskSortDirection
} from '../../../core/models/task.model';

import { Project } from '../../../core/models/project.model';

import { TaskService } from '../../../core/services/task.service';
import { ProjectService } from '../../../core/services/project.service';

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatIconModule,
    MatPaginatorModule
  ],
  templateUrl: './task-list.html',
  styleUrl: './task-list.css'
})
export class TaskList implements OnInit {

  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

  private readonly destroyRef = inject(DestroyRef);
  private taskSearchSubscription?: Subscription;

  @ViewChild('taskFormDirective')
  private formDirective?: FormGroupDirective;

  readonly tasks = signal<Task[]>([]);
  readonly projects = signal<Project[]>([]);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly projectsLoading = signal(false);
  readonly projectError = signal('');

  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly loadFailed = signal(false);

  private readonly activeFilters =
    signal<Omit<TaskSearchQuery, 'page' | 'size'>>({
      sortBy: 'createdAt',
      direction: 'desc'
    });

  readonly hasActiveFilters = computed(() => {
    const filters = this.activeFilters();

    return !!(
      filters.search ||
      filters.status ||
      filters.priority ||
      filters.projectId !== undefined ||
      filters.unassigned
    );
  });

  readonly filterForm = this.fb.nonNullable.group({
    search: ['', Validators.maxLength(200)],
    status: this.fb.nonNullable.control<TaskStatus | ''>(''),
    priority: this.fb.nonNullable.control<TaskPriority | ''>(''),
    project: this.fb.nonNullable.control<number | 'all' | 'unassigned'>('all'),
    sortBy: this.fb.nonNullable.control<TaskSortBy>('createdAt'),
    direction: this.fb.nonNullable.control<TaskSortDirection>('desc')
  });

  readonly editingTaskId = signal<number | null>(null);

  readonly statuses: TaskStatus[] = [
    'TODO',
    'IN_PROGRESS',
    'COMPLETED'
  ];

  readonly priorities: TaskPriority[] = [
    'LOW',
    'MEDIUM',
    'HIGH'
  ];

  readonly displayedColumns = [
    'title',
    'project',
    'status',
    'priority',
    'dueDate',
    'actions'
  ];

  readonly taskForm = this.fb.nonNullable.group({
    title: [
      '',
      [
        Validators.required,
        Validators.maxLength(150),
        Validators.pattern(/\S/)
      ]
    ],
    description: [
      '',
      Validators.maxLength(2000)
    ],
    status: [
      'TODO' as TaskStatus,
      Validators.required
    ],
    priority: [
      'MEDIUM' as TaskPriority,
      Validators.required
    ],
    dueDate: [''],
    projectId: this.fb.control<number | null>(null)
  });

  ngOnInit(): void {
    this.loadTasks();
    this.loadProjects();
  }

  loadTasks(): void {

    this.taskSearchSubscription?.unsubscribe();

    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set('');

    const query: TaskSearchQuery = {
      ...this.activeFilters(),
      page: this.pageIndex(),
      size: this.pageSize()
    };

    this.taskSearchSubscription = this.taskService
      .searchTasks(query)
      .pipe(
        switchMap(result => {

          // Return to the last available page after data changes.
          if (query.page > 0 && query.page >= result.totalPages) {
            return this.taskService.searchTasks({
              ...query,
              page: Math.max(0, result.totalPages - 1)
            });
          }

          return of(result);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: result => {
          this.tasks.set(result.content);
          this.pageIndex.set(result.page);
          this.pageSize.set(result.size);
          this.totalElements.set(result.totalElements);
          this.loading.set(false);
        },
        error: () => {
          this.tasks.set([]);
          this.totalElements.set(0);
          this.loadFailed.set(true);
          this.error.set(
            'Unable to load tasks. Please try again.'
          );
          this.loading.set(false);
        }
      });
  }

  applyFilters(): void {

    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      return;
    }

    const filters = this.filterForm.getRawValue();

    this.activeFilters.set({
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
      priority: filters.priority || undefined,
      projectId: typeof filters.project === 'number'
        ? filters.project
        : undefined,
      unassigned: filters.project === 'unassigned',
      sortBy: filters.sortBy,
      direction: filters.direction
    });

    this.pageIndex.set(0);
    this.loadTasks();
  }

  clearFilters(): void {

    this.filterForm.reset({
      search: '',
      status: '',
      priority: '',
      project: 'all',
      sortBy: 'createdAt',
      direction: 'desc'
    });

    this.activeFilters.set({
      sortBy: 'createdAt',
      direction: 'desc'
    });

    this.pageIndex.set(0);
    this.loadTasks();
  }

  onPageChange(event: PageEvent): void {

    const sizeChanged = event.pageSize !== this.pageSize();

    this.pageIndex.set(sizeChanged ? 0 : event.pageIndex);
    this.pageSize.set(event.pageSize);

    this.loadTasks();
  }

  loadProjects(): void {

    this.projectsLoading.set(true);
    this.projectError.set('');

    this.projectService.getAllProjects()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: projects => {
        this.projects.set(projects);
        this.projectsLoading.set(false);
      },
      error: () => {
        this.projectError.set(
          'Unable to load projects. Please refresh and try again.'
        );
        this.projectsLoading.set(false);
      }
    });
  }

  refreshData(): void {
    this.loadTasks();
    this.loadProjects();
  }

  saveTask(): void {

    if (
      this.taskForm.invalid ||
      this.saving() ||
      this.projectsLoading() ||
      this.projectError()
    ) {
      this.taskForm.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.success.set('');
    this.saving.set(true);

    const formValue = this.taskForm.getRawValue();

    const request: TaskRequest = {
      title: formValue.title.trim(),
      description: formValue.description.trim() || null,
      status: formValue.status,
      priority: formValue.priority,
      dueDate: formValue.dueDate || null,
      projectId: formValue.projectId
    };

    const editingId = this.editingTaskId();

    const operation = editingId === null
      ? this.taskService.createTask(request)
      : this.taskService.updateTask(editingId, request);

    operation
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: () => {

        this.success.set(
          editingId === null
            ? 'Task created successfully.'
            : 'Task updated successfully.'
        );

        this.saving.set(false);
        this.resetForm();
        this.loadTasks();
      },
      error: () => {
        this.error.set(
          'Unable to save task. Please try again.'
        );
        this.saving.set(false);
      }
    });
  }

  editTask(task: Task): void {

    this.editingTaskId.set(task.id);

    this.error.set('');
    this.success.set('');

    this.taskForm.patchValue({
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ?? '',
      projectId: task.projectId
    });
  }

  deleteTask(task: Task): void {

    const confirmed = window.confirm(
      `Delete "${task.title}"?`
    );

    if (!confirmed) {
      return;
    }

    this.error.set('');
    this.success.set('');

    this.taskService.deleteTask(task.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: () => {

        this.success.set(
          'Task deleted successfully.'
        );

        if (this.editingTaskId() === task.id) {
          this.resetForm();
        }

        this.loadTasks();
      },
      error: () => {
        this.error.set(
          'Unable to delete task. Please try again.'
        );
      }
    });
  }

  resetForm(): void {

    this.editingTaskId.set(null);

    const initialValues = {
      title: '',
      description: '',
      status: 'TODO' as TaskStatus,
      priority: 'MEDIUM' as TaskPriority,
      dueDate: '',
      projectId: null
    };

    if (this.formDirective) {
      this.formDirective.resetForm(initialValues);
    } else {
      this.taskForm.reset(initialValues);
    }
  }

  formatStatus(status: TaskStatus): string {
    switch (status) {
      case 'TODO':
        return 'To Do';
      case 'IN_PROGRESS':
        return 'In Progress';
      case 'COMPLETED':
        return 'Completed';
      default:
        return status;
    }
  }
}
