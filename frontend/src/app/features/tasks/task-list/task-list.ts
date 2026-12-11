
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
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

import { TaskService } from '../../../core/services/task.service';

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
  private readonly fb = inject(FormBuilder);

  readonly tasks = signal<Task[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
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
    'status',
    'priority',
    'dueDate',
    'actions'
  ];

  readonly taskForm = this.fb.nonNullable.group({
    title: ['', [
      Validators.required,
      Validators.maxLength(150),
      Validators.pattern(/\S/)
    ]],
    description: ['', Validators.maxLength(2000)],
    status: ['TODO' as TaskStatus, Validators.required],
    priority: ['MEDIUM' as TaskPriority, Validators.required],
    dueDate: ['']
  });

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    this.loading.set(true);
    this.error.set('');

    this.taskService.getAllTasks().subscribe({
      next: (tasks) => {
        this.tasks.set(tasks);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Unable to load tasks. Please try again.');
        this.loading.set(false);
      }
    });
  }

  saveTask(): void {
    if (this.taskForm.invalid || this.saving()) {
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
      dueDate: formValue.dueDate || null
    };

    const taskId = this.editingTaskId();

    const operation = taskId === null
      ? this.taskService.createTask(request)
      : this.taskService.updateTask(taskId, request);

    operation.subscribe({
      next: () => {
        this.success.set(
          taskId === null
            ? 'Task created successfully.'
            : 'Task updated successfully.'
        );

        this.saving.set(false);
        this.resetForm();
        this.loadTasks();
      },
      error: () => {
        this.error.set('Unable to save task. Please try again.');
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
      dueDate: task.dueDate ?? ''
    });
  }

  deleteTask(task: Task): void {
    if (!window.confirm(`Delete "${task.title}"?`)) {
      return;
    }

    this.error.set('');
    this.success.set('');

    this.taskService.deleteTask(task.id).subscribe({
      next: () => {
        this.success.set('Task deleted successfully.');

        if (this.editingTaskId() === task.id) {
          this.resetForm();
        }

        this.loadTasks();
      },
      error: () => {
        this.error.set('Unable to delete task. Please try again.');
      }
    });
  }

  resetForm(): void {
    this.editingTaskId.set(null);

    this.taskForm.reset({
      title: '',
      description: '',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: ''
    });
  }

  formatStatus(status: TaskStatus): string {
    switch (status) {
      case 'TODO':
        return 'To Do';
      case 'IN_PROGRESS':
        return 'In Progress';
      case 'COMPLETED':
        return 'Completed';
    }
  }
}
