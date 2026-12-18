package com.taskflow.backend.service;

import com.taskflow.backend.dto.ProjectRequest;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.Project;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.User;
import com.taskflow.backend.exception.ResourceNotFoundException;
import com.taskflow.backend.mapper.ProjectMapper;
import com.taskflow.backend.repository.ProjectRepository;
import com.taskflow.backend.repository.TaskRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProjectServiceTest {

    private ProjectRepository projectRepository;
    private TaskRepository taskRepository;
    private ProjectMapper projectMapper;
    private CurrentUserService currentUserService;
    private ProjectService projectService;

    private ProjectRequest request;
    private Project project;
    private Project savedProject;
    private ProjectResponse response;
    private User owner;

    private final Long ownerId = 1L;
    private final Long projectId = 20L;

    @BeforeEach
    void setUp() {

        projectRepository = mock(ProjectRepository.class);
        taskRepository = mock(TaskRepository.class);
        projectMapper = mock(ProjectMapper.class);
        currentUserService = mock(CurrentUserService.class);

        projectService = new ProjectService(
                projectRepository,
                taskRepository,
                projectMapper,
                currentUserService
        );

        request = new ProjectRequest(
                "Test Project",
                "Project description"
        );

        project = mock(Project.class);
        savedProject = mock(Project.class);
        response = mock(ProjectResponse.class);
        owner = mock(User.class);

        when(project.getId()).thenReturn(projectId);
        when(savedProject.getId()).thenReturn(projectId);
        when(owner.getId()).thenReturn(ownerId);
    }

    private void authenticateOwner() {

        when(currentUserService.getCurrentUserId())
                .thenReturn(ownerId);
    }

    private void allowProjectAccess() {

        when(projectRepository.findByIdAndOwner_Id(
                projectId,
                ownerId
        )).thenReturn(Optional.of(project));
    }

    private void prepareResponse(Project target) {

        when(projectMapper.toResponse(target, 0L, 0L))
                .thenReturn(response);
    }

    @Test
    void shouldListOnlyOwnedProjects() {

        authenticateOwner();

        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");

        when(projectRepository.findAllByOwner_Id(ownerId, sort))
                .thenReturn(List.of(project));

        prepareResponse(project);

        assertEquals(
                List.of(response),
                projectService.getAllProjects()
        );

        verify(projectRepository)
                .findAllByOwner_Id(ownerId, sort);

        verify(projectRepository, never())
                .findAll(any(Sort.class));
    }

    @Test
    void shouldReturnEmptyListWhenUserOwnsNoProjects() {

        authenticateOwner();

        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");

        when(projectRepository.findAllByOwner_Id(ownerId, sort))
                .thenReturn(List.of());

        assertTrue(projectService.getAllProjects().isEmpty());

        verifyNoInteractions(taskRepository, projectMapper);
    }

    @Test
    void shouldRetrieveOwnedProject() {

        authenticateOwner();
        allowProjectAccess();
        prepareResponse(project);

        assertSame(
                response,
                projectService.getProjectById(projectId)
        );

        verify(projectRepository)
                .findByIdAndOwner_Id(projectId, ownerId);
    }

    @Test
    void shouldRejectReadingUnownedProject() {

        authenticateOwner();

        when(projectRepository.findByIdAndOwner_Id(
                projectId,
                ownerId
        )).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.getProjectById(projectId)
        );

        verifyNoInteractions(taskRepository, projectMapper);
    }

    @Test
    void shouldAssignCurrentUserAsProjectOwner() {

        when(currentUserService.getCurrentUser())
                .thenReturn(owner);

        Project newProject = new Project();

        when(projectMapper.toEntity(request))
                .thenReturn(newProject);

        when(projectRepository.saveAndFlush(newProject))
                .thenReturn(savedProject);

        prepareResponse(savedProject);

        assertSame(
                response,
                projectService.createProject(request)
        );

        assertSame(owner, newProject.getOwner());

        verify(projectRepository).saveAndFlush(newProject);
    }

    @Test
    void shouldUpdateOwnedProjectWithoutChangingOwner() {

        authenticateOwner();
        allowProjectAccess();

        when(projectRepository.saveAndFlush(project))
                .thenReturn(project);

        prepareResponse(project);

        assertSame(
                response,
                projectService.updateProject(projectId, request)
        );

        verify(projectMapper).updateEntity(project, request);
        verify(projectRepository).saveAndFlush(project);
        verify(project, never()).setOwner(any(User.class));
    }

    @Test
    void shouldRejectUpdatingUnownedProject() {

        authenticateOwner();

        when(projectRepository.findByIdAndOwner_Id(
                projectId,
                ownerId
        )).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.updateProject(projectId, request)
        );

        verifyNoInteractions(projectMapper, taskRepository);

        verify(projectRepository, never())
                .saveAndFlush(any(Project.class));
    }

    @Test
    void shouldDeleteOwnedProject() {

        authenticateOwner();
        allowProjectAccess();

        projectService.deleteProject(projectId);

        verify(projectRepository).delete(project);
    }

    @Test
    void shouldRejectDeletingUnownedProject() {

        authenticateOwner();

        when(projectRepository.findByIdAndOwner_Id(
                projectId,
                ownerId
        )).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.deleteProject(projectId)
        );

        verify(projectRepository, never())
                .delete(any(Project.class));
    }

    @Test
    void shouldCountOnlyTasksOwnedByCurrentUser() {

        authenticateOwner();
        allowProjectAccess();

        when(taskRepository.countByProject_IdAndOwner_Id(
                projectId,
                ownerId
        )).thenReturn(4L);

        when(taskRepository.countByProject_IdAndOwner_IdAndStatus(
                projectId,
                ownerId,
                TaskStatus.COMPLETED
        )).thenReturn(2L);

        when(projectMapper.toResponse(project, 4L, 2L))
                .thenReturn(response);

        assertSame(
                response,
                projectService.getProjectById(projectId)
        );

        verify(taskRepository)
                .countByProject_IdAndOwner_Id(projectId, ownerId);

        verify(taskRepository)
                .countByProject_IdAndOwner_IdAndStatus(
                        projectId,
                        ownerId,
                        TaskStatus.COMPLETED
                );

        verify(taskRepository, never())
                .countByProject_Id(anyLong());

        verify(taskRepository, never())
                .countByProject_IdAndStatus(
                        anyLong(),
                        any(TaskStatus.class)
                );
    }

    @Test
    void shouldCalculateCorrectCompletionPercentage() {

        ProjectMapper realMapper = new ProjectMapper();

        ProjectResponse result =
                realMapper.toResponse(project, 4L, 2L);

        assertEquals(50.0, result.completionPercentage(), 0.001);

        ProjectResponse emptyResult =
                realMapper.toResponse(project, 0L, 0L);

        assertEquals(
                0.0,
                emptyResult.completionPercentage(),
                0.001
        );
    }
}
