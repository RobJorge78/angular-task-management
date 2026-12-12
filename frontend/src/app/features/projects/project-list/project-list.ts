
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
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';

import {
  Project,
  ProjectRequest
} from '../../../core/models/project.model';

import { ProjectService } from '../../../core/services/project.service';

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatIconModule
  ],
  templateUrl: './project-list.html',
  styleUrl: './project-list.css'
})
export class ProjectList implements OnInit {

  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

  @ViewChild(FormGroupDirective)
  private formDirective?: FormGroupDirective;

  readonly projects = signal<Project[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly editingProjectId = signal<number | null>(null);

  readonly projectForm = this.fb.nonNullable.group({
    name: [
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
    ]
  });

  ngOnInit(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.loading.set(true);
    this.error.set('');

    this.projectService.getAllProjects().subscribe({
      next: projects => {
        this.projects.set(projects);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(
          'Unable to load projects. Please try again.'
        );
        this.loading.set(false);
      }
    });
  }

  saveProject(): void {

    if (this.projectForm.invalid || this.saving()) {
      this.projectForm.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.success.set('');
    this.saving.set(true);

    const formValue = this.projectForm.getRawValue();

    const request: ProjectRequest = {
      name: formValue.name.trim(),
      description: formValue.description.trim() || null
    };

    const editingId = this.editingProjectId();

    const operation = editingId === null
      ? this.projectService.createProject(request)
      : this.projectService.updateProject(editingId, request);

    operation.subscribe({
      next: () => {

        this.success.set(
          editingId === null
            ? 'Project created successfully.'
            : 'Project updated successfully.'
        );

        this.saving.set(false);
        this.resetForm();
        this.loadProjects();
      },
      error: () => {
        this.error.set(
          'Unable to save project. Please try again.'
        );
        this.saving.set(false);
      }
    });
  }

  editProject(project: Project): void {

    this.editingProjectId.set(project.id);

    this.error.set('');
    this.success.set('');

    this.projectForm.patchValue({
      name: project.name,
      description: project.description ?? ''
    });
  }

  deleteProject(project: Project): void {

    const confirmed = window.confirm(
      `Delete "${project.name}"? Its tasks will be preserved but become unassigned.`
    );

    if (!confirmed) {
      return;
    }

    this.error.set('');
    this.success.set('');

    this.projectService.deleteProject(project.id).subscribe({
      next: () => {

        this.success.set(
          'Project deleted successfully. Associated tasks were preserved.'
        );

        if (this.editingProjectId() === project.id) {
          this.resetForm();
        }

        this.loadProjects();
      },
      error: () => {
        this.error.set(
          'Unable to delete project. Please try again.'
        );
      }
    });
  }

  resetForm(): void {

    this.editingProjectId.set(null);

    const initialValues = {
      name: '',
      description: ''
    };

    if (this.formDirective) {
      this.formDirective.resetForm(initialValues);
    } else {
      this.projectForm.reset(initialValues);
    }
  }
}
