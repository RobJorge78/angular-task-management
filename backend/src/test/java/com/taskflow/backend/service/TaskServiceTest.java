package com.taskflow.backend.service;

import com.taskflow.backend.dto.TaskRequest;
import com.taskflow.backend.dto.TaskResponse;
import com.taskflow.backend.entity.Project;
import com.taskflow.backend.entity.Task;
import com.taskflow.backend.entity.User;
import com.taskflow.backend.exception.ResourceNotFoundException;
import com.taskflow.backend.mapper.TaskMapper;
import com.taskflow.backend.repository.ProjectRepository;
import com.taskflow.backend.repository.TaskRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TaskServiceTest {

    private TaskRepository taskRepository;
    private ProjectRepository projectRepository;
    private TaskMapper taskMapper;
    private CurrentUserService currentUserService;
    private TaskService taskService;

    private TaskRequest request;
    private TaskResponse response;
    private Task task;
    private User owner;

    private final Long ownerId = 1L;
    private final Long taskId = 10L;
    private final Long projectId = 20L;

    @BeforeEach
    void setUp() {

        taskRepository = mock(TaskRepository.class);
        projectRepository = mock(ProjectRepository.class);
        taskMapper = mock(TaskMapper.class);
        currentUserService = mock(CurrentUserService.class);

        taskService = new TaskService(
                taskRepository,
                projectRepository,
                taskMapper,
                currentUserService
        );

        request = mock(TaskRequest.class);
        when(request.projectId()).thenReturn(null);
        response = mock(TaskResponse.class);
        task = new Task();
        owner = mock(User.class);
    }

    private void authenticateOwner() {

        when(currentUserService.getCurrentUserId())
                .thenReturn(ownerId);
    }

    private void authenticateCreatingOwner() {

        when(currentUserService.getCurrentUser())
                .thenReturn(owner);

        when(owner.getId()).thenReturn(ownerId);
    }

    private void allowTaskAccess() {

        when(taskRepository.findByIdAndOwner_Id(taskId, ownerId))
                .thenReturn(Optional.of(task));
    }

    @Test
    void shouldListOnlyOwnedTasks() {

        authenticateOwner();

        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");

        when(taskRepository.findAllByOwner_Id(ownerId, sort))
                .thenReturn(List.of(task));

        when(taskMapper.toResponse(task)).thenReturn(response);

        assertEquals(List.of(response), taskService.getAllTasks());

        verify(taskRepository)
                .findAllByOwner_Id(ownerId, sort);

        verify(taskRepository, never()).findAll(any(Sort.class));
    }

    @Test
    void shouldRetrieveOwnedTask() {

        authenticateOwner();
        allowTaskAccess();

        when(taskMapper.toResponse(task)).thenReturn(response);

        assertSame(response, taskService.getTaskById(taskId));

        verify(taskRepository)
                .findByIdAndOwner_Id(taskId, ownerId);
    }

    @Test
    void shouldRejectReadingUnownedTask() {

        authenticateOwner();

        when(taskRepository.findByIdAndOwner_Id(taskId, ownerId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.getTaskById(taskId)
        );

        verifyNoInteractions(taskMapper);
    }

    @Test
    void shouldAssignCurrentUserAsTaskOwner() {

        authenticateCreatingOwner();

        when(taskMapper.toEntity(request)).thenReturn(task);
        when(taskRepository.saveAndFlush(task)).thenReturn(task);
        when(taskMapper.toResponse(task)).thenReturn(response);

        assertSame(response, taskService.createTask(request));
        assertSame(owner, task.getOwner());
        assertNull(task.getProject());

        verify(taskRepository).saveAndFlush(task);
    }

    @Test
    void shouldCreateTaskWithOwnedProject() {

        authenticateCreatingOwner();

        Project project = new Project();

        when(request.projectId()).thenReturn(projectId);
        when(taskMapper.toEntity(request)).thenReturn(task);

        when(projectRepository.findByIdAndOwner_Id(projectId, ownerId))
                .thenReturn(Optional.of(project));

        when(taskRepository.saveAndFlush(task)).thenReturn(task);
        when(taskMapper.toResponse(task)).thenReturn(response);

        assertSame(response, taskService.createTask(request));
        assertSame(owner, task.getOwner());
        assertSame(project, task.getProject());
    }

    @Test
    void shouldRejectCreatingTaskWithUnownedProject() {

        authenticateCreatingOwner();

        when(request.projectId()).thenReturn(projectId);
        when(taskMapper.toEntity(request)).thenReturn(task);

        when(projectRepository.findByIdAndOwner_Id(projectId, ownerId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.createTask(request)
        );

        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    void shouldUpdateOwnedTaskWithoutChangingOwner() {

        authenticateOwner();
        allowTaskAccess();

        task.setOwner(owner);
        task.setProject(new Project());

        when(taskRepository.saveAndFlush(task)).thenReturn(task);
        when(taskMapper.toResponse(task)).thenReturn(response);

        assertSame(response, taskService.updateTask(taskId, request));
        assertSame(owner, task.getOwner());
        assertNull(task.getProject());

        verify(taskMapper).updateEntity(task, request);
        verify(taskRepository).saveAndFlush(task);
    }

    @Test
    void shouldRejectUpdatingUnownedTask() {

        authenticateOwner();

        when(taskRepository.findByIdAndOwner_Id(taskId, ownerId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.updateTask(taskId, request)
        );

        verifyNoInteractions(taskMapper);
        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    void shouldRejectUpdatingTaskWithUnownedProject() {

        authenticateOwner();
        allowTaskAccess();

        when(request.projectId()).thenReturn(projectId);

        when(projectRepository.findByIdAndOwner_Id(projectId, ownerId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.updateTask(taskId, request)
        );

        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    void shouldDeleteOwnedTask() {

        authenticateOwner();
        allowTaskAccess();

        taskService.deleteTask(taskId);

        verify(taskRepository).delete(task);
    }

    @Test
    void shouldRejectDeletingUnownedTask() {

        authenticateOwner();

        when(taskRepository.findByIdAndOwner_Id(taskId, ownerId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.deleteTask(taskId)
        );

        verify(taskRepository, never()).delete(any(Task.class));
    }
}

