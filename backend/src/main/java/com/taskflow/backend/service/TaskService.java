
package com.taskflow.backend.service;

import com.taskflow.backend.dto.TaskRequest;
import com.taskflow.backend.dto.TaskResponse;
import com.taskflow.backend.entity.Task;
import com.taskflow.backend.entity.Project;
import com.taskflow.backend.exception.ResourceNotFoundException;
import com.taskflow.backend.mapper.TaskMapper;
import com.taskflow.backend.repository.TaskRepository;
import com.taskflow.backend.repository.ProjectRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Sort;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final TaskMapper taskMapper;

    public TaskService(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            TaskMapper taskMapper) {

        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.taskMapper = taskMapper;
    }

    public List<TaskResponse> getAllTasks() {
        return taskRepository
                .findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(taskMapper::toResponse)
                .toList();
    }

    public TaskResponse getTaskById(Long id) {
        return taskMapper.toResponse(findTask(id));
    }

    @Transactional
    public TaskResponse createTask(TaskRequest request) {

        Task task = taskMapper.toEntity(request);

        assignProject(task, request.projectId());

        Task savedTask = taskRepository.saveAndFlush(task);

        return taskMapper.toResponse(savedTask);
    }

    @Transactional
    public TaskResponse updateTask(
            Long id,
            TaskRequest request) {

        Task task = findTask(id);

        taskMapper.updateEntity(task, request);

        assignProject(task, request.projectId());

        Task updatedTask = taskRepository.saveAndFlush(task);

        return taskMapper.toResponse(updatedTask);
    }

    @Transactional
    public void deleteTask(Long id) {
        Task task = findTask(id);

        taskRepository.delete(task);
    }

    private Task findTask(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Task not found with ID: " + id
                ));
    }

    private void assignProject(Task task, Long projectId) {

        if (projectId == null) {
            task.setProject(null);
            return;
        }

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Project not found with ID: " + projectId
                ));

        task.setProject(project);
    }
}
