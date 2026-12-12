
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormGroupDirective } from '@angular/forms';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { of, throwError } from 'rxjs';

import { ProjectList } from './project-list';
import { ProjectService } from '../../../core/services/project.service';
import { Project } from '../../../core/models/project.model';

describe('ProjectList', () => {

  let component: ProjectList;
  let fixture: ComponentFixture<ProjectList>;

  const mockProject: Project = {
    id: 1,
    name: 'TaskFlow Portfolio',
    description: 'Full-stack project management application',
    totalTasks: 4,
    completedTasks: 2,
    completionPercentage: 50,
    createdAt: '2026-12-11T00:00:00Z',
    updatedAt: '2026-12-11T00:00:00Z'
  };

  const mockProjectService = {
    getAllProjects: vi.fn(),
    getProjectById: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn()
  };

  beforeEach(async () => {

    vi.resetAllMocks();

    mockProjectService.getAllProjects.mockReturnValue(
      of([mockProject])
    );

    mockProjectService.getProjectById.mockReturnValue(
      of(mockProject)
    );

    mockProjectService.createProject.mockReturnValue(
      of(mockProject)
    );

    mockProjectService.updateProject.mockReturnValue(
      of({
        ...mockProject,
        name: 'Updated TaskFlow Portfolio'
      })
    );

    mockProjectService.deleteProject.mockReturnValue(
      of(undefined)
    );

    await TestBed.configureTestingModule({
      imports: [ProjectList],
      providers: [
        {
          provide: ProjectService,
          useValue: mockProjectService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectList);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create the component', () => {

    expect(component).toBeTruthy();

  });

  it('should load projects on initialization', () => {

    expect(
      mockProjectService.getAllProjects
    ).toHaveBeenCalled();

    expect(component.projects()).toEqual(
      [mockProject]
    );

    expect(component.loading()).toBe(false);

  });

  it('should display an empty project list', () => {

    mockProjectService.getAllProjects.mockReturnValue(
      of([])
    );

    component.loadProjects();

    fixture.detectChanges();

    expect(component.projects()).toEqual([]);

    expect(
      fixture.nativeElement.textContent
    ).toContain('No projects yet');

  });

  it('should reject an empty project name', () => {

    component.projectForm.patchValue({
      name: ''
    });

    expect(component.projectForm.invalid).toBe(true);

    component.saveProject();

    expect(
      mockProjectService.createProject
    ).not.toHaveBeenCalled();

  });

  it('should reject a whitespace-only project name', () => {

    component.projectForm.patchValue({
      name: '   '
    });

    expect(component.projectForm.invalid).toBe(true);

  });

  it('should reject a name exceeding 150 characters', () => {

    component.projectForm.patchValue({
      name: 'a'.repeat(151)
    });

    expect(component.projectForm.invalid).toBe(true);

  });

  it('should reject a description exceeding 2000 characters', () => {

    component.projectForm.patchValue({
      name: 'Valid project',
      description: 'a'.repeat(2001)
    });

    expect(component.projectForm.invalid).toBe(true);

  });

  it('should create a valid project', () => {

    component.projectForm.patchValue({
      name: 'TaskFlow Portfolio',
      description: 'Full-stack project management application'
    });

    component.saveProject();

    expect(
      mockProjectService.createProject
    ).toHaveBeenCalledWith({
      name: 'TaskFlow Portfolio',
      description: 'Full-stack project management application'
    });

    expect(component.success()).toBe(
      'Project created successfully.'
    );

    expect(component.saving()).toBe(false);

  });

  it('should create a project without a description', () => {

    component.projectForm.patchValue({
      name: 'New Project',
      description: ''
    });

    component.saveProject();

    expect(
      mockProjectService.createProject
    ).toHaveBeenCalledWith({
      name: 'New Project',
      description: null
    });

  });

  it('should trim project form values before saving', () => {

    component.projectForm.patchValue({
      name: '  TaskFlow Portfolio  ',
      description: '  Project description  '
    });

    component.saveProject();

    expect(
      mockProjectService.createProject
    ).toHaveBeenCalledWith({
      name: 'TaskFlow Portfolio',
      description: 'Project description'
    });

  });

  it('should populate the form when editing a project', () => {

    component.editProject(mockProject);

    expect(component.editingProjectId()).toBe(1);

    expect(
      component.projectForm.getRawValue()
    ).toEqual({
      name: mockProject.name,
      description: mockProject.description
    });

  });

  it('should update an existing project', () => {

    component.editProject(mockProject);

    component.projectForm.patchValue({
      name: 'Updated TaskFlow Portfolio'
    });

    component.saveProject();

    expect(
      mockProjectService.updateProject
    ).toHaveBeenCalledWith(
      1,
      {
        name: 'Updated TaskFlow Portfolio',
        description: mockProject.description
      }
    );

    expect(component.success()).toBe(
      'Project updated successfully.'
    );

  });

  it('should delete a project after confirmation', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteProject(mockProject);

    expect(
      mockProjectService.deleteProject
    ).toHaveBeenCalledWith(1);

    expect(component.success()).toBe(
      'Project deleted successfully. Associated tasks were preserved.'
    );

  });

  it('should cancel project deletion', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteProject(mockProject);

    expect(
      mockProjectService.deleteProject
    ).not.toHaveBeenCalled();

  });

  it('should reset the project form', () => {

    component.editProject(mockProject);

    component.resetForm();

    expect(component.editingProjectId()).toBeNull();

    expect(
      component.projectForm.getRawValue()
    ).toEqual({
      name: '',
      description: ''
    });

    expect(component.projectForm.pristine).toBe(true);
    expect(component.projectForm.untouched).toBe(true);

  });

  it('should reset the submitted state after saving', () => {

    component.projectForm.patchValue({
      name: 'TaskFlow Portfolio'
    });

    const formElement = fixture.debugElement.query(
      By.directive(FormGroupDirective)
    );

    const formDirective = formElement.injector.get(
      FormGroupDirective
    );

    formElement.triggerEventHandler(
      'submit',
      new Event('submit', { cancelable: true })
    );

    fixture.detectChanges();

    expect(
      mockProjectService.createProject
    ).toHaveBeenCalled();

    expect(formDirective.submitted).toBe(false);

    expect(component.projectForm.pristine).toBe(true);
    expect(component.projectForm.untouched).toBe(true);

  });

  it('should display project completion statistics', () => {

    fixture.detectChanges();

    const pageContent =
      fixture.nativeElement.textContent;

    expect(pageContent).toContain('50%');

    expect(pageContent).toContain(
      '2 of 4 tasks completed'
    );

  });

  it('should handle a project loading error', () => {

    mockProjectService.getAllProjects.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.loadProjects();

    expect(component.error()).toBe(
      'Unable to load projects. Please try again.'
    );

    expect(component.loading()).toBe(false);

  });

  it('should handle a project saving error', () => {

    mockProjectService.createProject.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.projectForm.patchValue({
      name: 'Valid project'
    });

    component.saveProject();

    expect(component.error()).toBe(
      'Unable to save project. Please try again.'
    );

    expect(component.saving()).toBe(false);

  });

  it('should handle a project deletion error', () => {

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    mockProjectService.deleteProject.mockReturnValue(
      throwError(() => new Error('Network error'))
    );

    component.deleteProject(mockProject);

    expect(component.error()).toBe(
      'Unable to delete project. Please try again.'
    );

  });

  it('should prevent duplicate submissions while saving', () => {

    component.projectForm.patchValue({
      name: 'Valid project'
    });

    component.saving.set(true);

    component.saveProject();

    expect(
      mockProjectService.createProject
    ).not.toHaveBeenCalled();

  });

});
