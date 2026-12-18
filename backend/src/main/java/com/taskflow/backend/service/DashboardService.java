package com.taskflow.backend.service;

import com.taskflow.backend.dto.DashboardSummaryResponse;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.repository.TaskRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final TaskRepository taskRepository;
    private final ProjectService projectService;
    private final CurrentUserService currentUserService;

    public DashboardService(
            TaskRepository taskRepository,
            ProjectService projectService,
            CurrentUserService currentUserService) {

        this.taskRepository = taskRepository;
        this.projectService = projectService;
        this.currentUserService = currentUserService;
    }

    public DashboardSummaryResponse getSummary() {

        Long ownerId = currentUserService.getCurrentUserId();

        long totalTasks =
                taskRepository.countByOwner_Id(ownerId);

        long completedTasks =
                taskRepository.countByOwner_IdAndStatus(
                        ownerId,
                        TaskStatus.COMPLETED
                );

        long outstandingTasks = totalTasks - completedTasks;

        long overdueTasks =
                taskRepository
                        .countByOwner_IdAndDueDateBeforeAndStatusNot(
                                ownerId,
                                LocalDate.now(ZoneOffset.UTC),
                                TaskStatus.COMPLETED
                        );

        double completionPercentage = totalTasks == 0
                ? 0.0
                : (completedTasks * 100.0) / totalTasks;

        long todoTasks =
                taskRepository.countByOwner_IdAndStatus(
                        ownerId,
                        TaskStatus.TODO
                );

        long inProgressTasks =
                taskRepository.countByOwner_IdAndStatus(
                        ownerId,
                        TaskStatus.IN_PROGRESS
                );

        long lowPriorityTasks =
                taskRepository.countByOwner_IdAndPriority(
                        ownerId,
                        TaskPriority.LOW
                );

        long mediumPriorityTasks =
                taskRepository.countByOwner_IdAndPriority(
                        ownerId,
                        TaskPriority.MEDIUM
                );

        long highPriorityTasks =
                taskRepository.countByOwner_IdAndPriority(
                        ownerId,
                        TaskPriority.HIGH
                );

        List<ProjectResponse> projects =
                projectService.getAllProjects();

        return new DashboardSummaryResponse(
                totalTasks,
                completedTasks,
                outstandingTasks,
                overdueTasks,
                completionPercentage,
                todoTasks,
                inProgressTasks,
                lowPriorityTasks,
                mediumPriorityTasks,
                highPriorityTasks,
                projects.size(),
                projects
        );
    }
}
