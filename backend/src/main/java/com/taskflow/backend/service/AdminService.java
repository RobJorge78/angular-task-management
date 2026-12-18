package com.taskflow.backend.service;

import com.taskflow.backend.dto.AdminSummaryResponse;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.repository.UserRepository;
import com.taskflow.backend.repository.ProjectRepository;
import com.taskflow.backend.repository.TaskRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;

@Service
@Transactional(readOnly = true)
public class AdminService {

    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final CurrentUserService currentUserService;

    public AdminService(
            UserRepository userRepository,
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            CurrentUserService currentUserService) {

        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.currentUserService = currentUserService;
    }

    @PreAuthorize("hasRole('ADMIN')")
    public AdminSummaryResponse getSummary() {

        var currentUser = currentUserService.getCurrentUser();

        boolean isAdmin = currentUser.getRoles()
                .stream()
                .anyMatch(role ->
                        "ROLE_ADMIN".equals(role.getName()));

        if (!isAdmin) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Administrator access required"
            );
        }

        return new AdminSummaryResponse(
                userRepository.count(),
                projectRepository.count(),
                taskRepository.count(),
                taskRepository.countByStatus(TaskStatus.COMPLETED)
        );
    }
}
