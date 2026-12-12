
package com.taskflow.backend.service;

import com.taskflow.backend.dto.ProjectRequest;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.Project;
import com.taskflow.backend.entity.TaskStatus;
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

    public ProjectService(
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            ProjectMapper projectMapper) {

        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.projectMapper = projectMapper;
    }

    public List<ProjectResponse> getAllProjects() {
        return projectRepository
                .findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(this::buildResponse)
                .toList();
    }

    public ProjectResponse getProjectById(Long id) {
        return buildResponse(findProject(id));
    }

    @Transactional
    public ProjectResponse createProject(ProjectRequest request) {
        Project project = projectMapper.toEntity(request);

        Project savedProject =
                projectRepository.saveAndFlush(project);

        return buildResponse(savedProject);
    }

    @Transactional
    public ProjectResponse updateProject(
            Long id,
            ProjectRequest request) {

        Project project = findProject(id);

        projectMapper.updateEntity(project, request);

        Project updatedProject =
                projectRepository.saveAndFlush(project);

        return buildResponse(updatedProject);
    }

    @Transactional
    public void deleteProject(Long id) {
        Project project = findProject(id);

        projectRepository.delete(project);
    }

    private Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Project not found with ID: " + id
                ));
    }

    private ProjectResponse buildResponse(Project project) {

        long totalTasks =
                taskRepository.countByProject_Id(project.getId());

        long completedTasks =
                taskRepository.countByProject_IdAndStatus(
                        project.getId(),
                        TaskStatus.COMPLETED
                );

        return projectMapper.toResponse(
                project,
                totalTasks,
                completedTasks
        );
    }
}
