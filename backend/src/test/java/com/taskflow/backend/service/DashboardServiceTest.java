package com.taskflow.backend.service;

import com.taskflow.backend.dto.DashboardSummaryResponse;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.repository.TaskRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DashboardServiceTest {

    private TaskRepository taskRepository;
    private ProjectService projectService;
    private CurrentUserService currentUserService;
    private DashboardService dashboardService;

    private final Long ownerId = 1L;

    @BeforeEach
    void setUp() {

        taskRepository = mock(TaskRepository.class);
        projectService = mock(ProjectService.class);
        currentUserService = mock(CurrentUserService.class);

        dashboardService = new DashboardService(
                taskRepository,
                projectService,
                currentUserService
        );

        when(currentUserService.getCurrentUserId())
                .thenReturn(ownerId);

        when(projectService.getAllProjects())
                .thenReturn(List.of());
    }

    @Test
    void shouldCalculateTaskStatistics() {

        when(taskRepository.countByOwner_Id(ownerId))
                .thenReturn(10L);

        when(taskRepository.countByOwner_IdAndStatus(
                ownerId,
                TaskStatus.COMPLETED
        )).thenReturn(4L);

        when(taskRepository.countByOwner_IdAndStatus(
                ownerId,
                TaskStatus.TODO
        )).thenReturn(3L);

        when(taskRepository.countByOwner_IdAndStatus(
                ownerId,
                TaskStatus.IN_PROGRESS
        )).thenReturn(3L);

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(10L, result.totalTasks());
        assertEquals(4L, result.completedTasks());
        assertEquals(6L, result.outstandingTasks());
        assertEquals(3L, result.todoTasks());
        assertEquals(3L, result.inProgressTasks());

        assertEquals(
                40.0,
                result.completionPercentage(),
                0.001
        );
    }

    @Test
    void shouldHandleEmptyDashboard() {

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(0L, result.totalTasks());
        assertEquals(0L, result.completedTasks());
        assertEquals(0L, result.outstandingTasks());
        assertEquals(0L, result.overdueTasks());
        assertEquals(0L, result.totalProjects());
        assertTrue(result.projects().isEmpty());

        assertEquals(
                0.0,
                result.completionPercentage(),
                0.001
        );
    }

    @Test
    void shouldCalculateFullCompletion() {

        when(taskRepository.countByOwner_Id(ownerId))
                .thenReturn(5L);

        when(taskRepository.countByOwner_IdAndStatus(
                ownerId,
                TaskStatus.COMPLETED
        )).thenReturn(5L);

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(0L, result.outstandingTasks());

        assertEquals(
                100.0,
                result.completionPercentage(),
                0.001
        );
    }

    @Test
    void shouldCountOverdueIncompleteTasks() {

        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        when(taskRepository
                .countByOwner_IdAndDueDateBeforeAndStatusNot(
                        ownerId,
                        today,
                        TaskStatus.COMPLETED
                )).thenReturn(2L);

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(2L, result.overdueTasks());

        verify(taskRepository)
                .countByOwner_IdAndDueDateBeforeAndStatusNot(
                        ownerId,
                        today,
                        TaskStatus.COMPLETED
                );
    }

    @Test
    void shouldCalculatePriorityDistribution() {

        when(taskRepository.countByOwner_IdAndPriority(
                ownerId,
                TaskPriority.LOW
        )).thenReturn(2L);

        when(taskRepository.countByOwner_IdAndPriority(
                ownerId,
                TaskPriority.MEDIUM
        )).thenReturn(5L);

        when(taskRepository.countByOwner_IdAndPriority(
                ownerId,
                TaskPriority.HIGH
        )).thenReturn(3L);

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(2L, result.lowPriorityTasks());
        assertEquals(5L, result.mediumPriorityTasks());
        assertEquals(3L, result.highPriorityTasks());
    }

    @Test
    void shouldUseOnlyAuthenticatedUserStatistics() {

        ProjectResponse project = mock(ProjectResponse.class);

        when(projectService.getAllProjects())
                .thenReturn(List.of(project));

        DashboardSummaryResponse result =
                dashboardService.getSummary();

        assertEquals(1L, result.totalProjects());
        assertEquals(List.of(project), result.projects());

        verify(currentUserService).getCurrentUserId();

        verify(taskRepository).countByOwner_Id(ownerId);

        for (TaskStatus status : TaskStatus.values()) {

            verify(taskRepository)
                    .countByOwner_IdAndStatus(ownerId, status);
        }

        for (TaskPriority priority : TaskPriority.values()) {

            verify(taskRepository)
                    .countByOwner_IdAndPriority(ownerId, priority);
        }

        verify(projectService).getAllProjects();

        verify(taskRepository, never()).count();

        verify(taskRepository, never())
                .countByStatus(any(TaskStatus.class));
    }
}
