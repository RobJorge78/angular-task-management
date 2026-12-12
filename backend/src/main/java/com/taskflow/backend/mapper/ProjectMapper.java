
package com.taskflow.backend.mapper;

import com.taskflow.backend.dto.ProjectRequest;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.Project;

import org.springframework.stereotype.Component;

@Component
public class ProjectMapper {

    public Project toEntity(ProjectRequest request) {
        Project project = new Project();

        updateEntity(project, request);

        return project;
    }

    public ProjectResponse toResponse(
            Project project,
            long totalTasks,
            long completedTasks) {

        double completionPercentage = totalTasks == 0
                ? 0.0
                : (completedTasks * 100.0) / totalTasks;

        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                totalTasks,
                completedTasks,
                completionPercentage,
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }

    public void updateEntity(
            Project project,
            ProjectRequest request) {

        project.setName(request.name());
        project.setDescription(request.description());
    }
}
