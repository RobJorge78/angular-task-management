package com.taskflow.backend.service;

import com.taskflow.backend.dto.TaskRequest;
import com.taskflow.backend.dto.TaskResponse;
import com.taskflow.backend.entity.Task;
import com.taskflow.backend.entity.Project;
import com.taskflow.backend.entity.User;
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
    private final CurrentUserService currentUserService;

    public TaskService(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            TaskMapper taskMapper,
            CurrentUserService currentUserService) {

        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.taskMapper = taskMapper;
        this.currentUserService = currentUserService;
    }

    public List<TaskResponse> getAllTasks() {

        Long ownerId = currentUserService.getCurrentUserId();

        return taskRepository
                .findAllByOwner_Id(
                        ownerId,
                        Sort.by(Sort.Direction.DESC, "createdAt")
                )
                .stream()
                .map(taskMapper::toResponse)
                .toList();
    }

    public TaskResponse getTaskById(Long id) {

        Long ownerId = currentUserService.getCurrentUserId();

        return taskMapper.toResponse(findTask(id, ownerId));
    }

    @Transactional
    public TaskResponse createTask(TaskRequest request) {

        User owner = currentUserService.getCurrentUser();

        Task task = taskMapper.toEntity(request);

        task.setOwner(owner);

        assignProject(task, request.projectId(), owner.getId());

        Task savedTask = taskRepository.saveAndFlush(task);

        return taskMapper.toResponse(savedTask);
    }

    @Transactional
    public TaskResponse updateTask(
            Long id,
            TaskRequest request) {

        Long ownerId = currentUserService.getCurrentUserId();

        Task task = findTask(id, ownerId);

        taskMapper.updateEntity(task, request);

        assignProject(task, request.projectId(), ownerId);

        Task updatedTask = taskRepository.saveAndFlush(task);

        return taskMapper.toResponse(updatedTask);
    }

    @Transactional
    public void deleteTask(Long id) {

        Long ownerId = currentUserService.getCurrentUserId();

        Task task = findTask(id, ownerId);

        taskRepository.delete(task);
    }

    private Task findTask(Long id, Long ownerId) {

        return taskRepository.findByIdAndOwner_Id(id, ownerId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Task not found with ID: " + id
                ));
    }

    private void assignProject(
            Task task,
            Long projectId,
            Long ownerId) {

        if (projectId == null) {
            task.setProject(null);
            return;
        }

        Project project = projectRepository
                .findByIdAndOwner_Id(projectId, ownerId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Project not found with ID: " + projectId
                ));

        task.setProject(project);
    }
}
