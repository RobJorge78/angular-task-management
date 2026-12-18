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

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Sort;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final ProjectMapper projectMapper;
    private final CurrentUserService currentUserService;

    public ProjectService(
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            ProjectMapper projectMapper,
            CurrentUserService currentUserService) {

        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.projectMapper = projectMapper;
        this.currentUserService = currentUserService;
    }

    public List<ProjectResponse> getAllProjects() {

        Long ownerId = currentUserService.getCurrentUserId();

        return projectRepository
                .findAllByOwner_Id(
                        ownerId,
                        Sort.by(Sort.Direction.DESC, "createdAt")
                )
                .stream()
                .map(project -> buildResponse(project, ownerId))
                .toList();
    }

    public ProjectResponse getProjectById(Long id) {

        Long ownerId = currentUserService.getCurrentUserId();

        return buildResponse(
                findProject(id, ownerId),
                ownerId
        );
    }

    @Transactional
    public ProjectResponse createProject(ProjectRequest request) {

        User owner = currentUserService.getCurrentUser();

        Project project = projectMapper.toEntity(request);

        project.setOwner(owner);

        Project savedProject =
                projectRepository.saveAndFlush(project);

        return buildResponse(savedProject, owner.getId());
    }

    @Transactional
    public ProjectResponse updateProject(
            Long id,
            ProjectRequest request) {

        Long ownerId = currentUserService.getCurrentUserId();

        Project project = findProject(id, ownerId);

        projectMapper.updateEntity(project, request);

        Project updatedProject =
                projectRepository.saveAndFlush(project);

        return buildResponse(updatedProject, ownerId);
    }

    @Transactional
    public void deleteProject(Long id) {

        Long ownerId = currentUserService.getCurrentUserId();

        Project project = findProject(id, ownerId);

        projectRepository.delete(project);
    }

    private Project findProject(Long id, Long ownerId) {

        return projectRepository.findByIdAndOwner_Id(id, ownerId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Project not found with ID: " + id
                ));
    }

    private ProjectResponse buildResponse(
            Project project,
            Long ownerId) {

        long totalTasks =
                taskRepository.countByProject_IdAndOwner_Id(
                        project.getId(),
                        ownerId
                );

        long completedTasks =
                taskRepository.countByProject_IdAndOwner_IdAndStatus(
                        project.getId(),
                        ownerId,
                        TaskStatus.COMPLETED
                );

        return projectMapper.toResponse(
                project,
                totalTasks,
                completedTasks
        );
    }
}
