
package com.taskflow.backend.mapper;

import com.taskflow.backend.dto.TaskRequest;
import com.taskflow.backend.dto.TaskResponse;
import com.taskflow.backend.entity.Task;
import com.taskflow.backend.entity.Project;

import org.springframework.stereotype.Component;

@Component
public class TaskMapper {

    public Task toEntity(TaskRequest request) {
        Task task = new Task();

        updateEntity(task, request);

        return task;
    }

    public TaskResponse toResponse(Task task) {

        Project project = task.getProject();

        return new TaskResponse(
                task.getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getPriority(),
                task.getDueDate(),
                project == null ? null : project.getId(),
                project == null ? null : project.getName(),
                task.getCreatedAt(),
                task.getUpdatedAt()
        );
    }

    public void updateEntity(
            Task task,
            TaskRequest request) {

        task.setTitle(request.title());
        task.setDescription(request.description());
        task.setStatus(request.status());
        task.setPriority(request.priority());
        task.setDueDate(request.dueDate());
    }
}
