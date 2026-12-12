
import {
  Component,
  OnInit,
  ViewChild,
  inject,
  signal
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

import {
  Task,
  TaskRequest,
  TaskStatus,
  TaskPriority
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
    MatIconModule
  ],
  templateUrl: './task-list.html',
  styleUrl: './task-list.css'
})
export class TaskList implements OnInit {

  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

  @ViewChild(FormGroupDirective)
  private formDirective?: FormGroupDirective;

  readonly tasks = signal<Task[]>([]);
  readonly projects = signal<Project[]>([]);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly projectsLoading = signal(false);
  readonly projectError = signal('');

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

    this.loading.set(true);
    this.error.set('');

    this.taskService.getAllTasks().subscribe({
      next: tasks => {
        this.tasks.set(tasks);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(
          'Unable to load tasks. Please try again.'
        );
        this.loading.set(false);
      }
    });
  }

  loadProjects(): void {

    this.projectsLoading.set(true);
    this.projectError.set('');

    this.projectService.getAllProjects().subscribe({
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

    operation.subscribe({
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

    this.taskService.deleteTask(task.id).subscribe({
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
