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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;

import com.taskflow.backend.dto.TaskPageResponse;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.exception.InvalidTaskSearchException;

import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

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

    public TaskPageResponse searchTasks(
            String search,
            TaskStatus status,
            TaskPriority priority,
            Long projectId,
            boolean unassigned,
            String sortBy,
            String direction,
            int page,
            int size) {

        if (page < 0) {
            throw new InvalidTaskSearchException(
                    "Page must be zero or greater");
        }

        if (size < 1 || size > 100) {
            throw new InvalidTaskSearchException(
                    "Page size must be between 1 and 100");
        }

        if ((long) page * size > Integer.MAX_VALUE) {
            throw new InvalidTaskSearchException(
                    "Requested page is too large");
        }

        if (projectId != null && projectId <= 0) {
            throw new InvalidTaskSearchException(
                    "Project ID must be positive");
        }

        if (unassigned && projectId != null) {
            throw new InvalidTaskSearchException(
                    "Choose a project or unassigned tasks, not both");
        }

        if (search != null && search.length() > 200) {
            throw new InvalidTaskSearchException(
                    "Search must not exceed 200 characters");
        }

        Set<String> allowedSortFields = Set.of(
                "title", "createdAt", "updatedAt", "dueDate"
        );

        if (!allowedSortFields.contains(sortBy)) {
            throw new InvalidTaskSearchException(
                    "Unsupported sort field");
        }

        if (!"asc".equalsIgnoreCase(direction)
                && !"desc".equalsIgnoreCase(direction)) {
            throw new InvalidTaskSearchException(
                    "Sort direction must be asc or desc");
        }

        Long ownerId = currentUserService.getCurrentUserId();

        String normalizedSearch = search == null
                ? ""
                : search.trim().toLowerCase(Locale.ROOT);

        String escapedSearch = normalizedSearch
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");

        String pattern = "%" + escapedSearch + "%";

        Specification<Task> specification =
                (root, query, cb) -> {

            List<Predicate> predicates = new ArrayList<>();

            // Every search must be restricted to the current owner.
            predicates.add(
                    cb.equal(root.get("owner").get("id"), ownerId)
            );

            if (!normalizedSearch.isEmpty()) {
                predicates.add(cb.or(
                        cb.like(
                                cb.lower(root.<String>get("title")),
                                pattern,
                                '\\'
                        ),
                        cb.like(
                                cb.lower(root.<String>get("description")),
                                pattern,
                                '\\'
                        )
                ));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }

            if (projectId != null) {
                predicates.add(
                        cb.equal(root.get("project").get("id"), projectId)
                );
            }

            if (unassigned) {
                predicates.add(cb.isNull(root.get("project")));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Sort.Direction sortDirection =
                Sort.Direction.fromString(direction);

        Sort sort = Sort.by(sortDirection, sortBy)
                .and(Sort.by(sortDirection, "id"));

        PageRequest pageable = PageRequest.of(page, size, sort);

        Page<TaskResponse> results = taskRepository
                .findAll(specification, pageable)
                .map(taskMapper::toResponse);

        return new TaskPageResponse(
                results.getContent(),
                results.getNumber(),
                results.getSize(),
                results.getTotalElements(),
                results.getTotalPages()
        );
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
