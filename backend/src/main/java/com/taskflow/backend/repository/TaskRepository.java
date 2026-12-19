package com.taskflow.backend.repository;

import com.taskflow.backend.entity.Task;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {

    List<Task> findAllByOwner_Id(Long ownerId, Sort sort);

    Optional<Task> findByIdAndOwner_Id(Long id, Long ownerId);

    long countByStatus(TaskStatus status);

    long countByProject_Id(Long projectId);

    long countByProject_IdAndStatus(
            Long projectId,
            TaskStatus status
    );

    long countByProject_IdAndOwner_Id(
            Long projectId,
            Long ownerId
    );

    long countByProject_IdAndOwner_IdAndStatus(
            Long projectId,
            Long ownerId,
            TaskStatus status
    );

    long countByOwner_Id(Long ownerId);

    long countByOwner_IdAndStatus(
            Long ownerId,
            TaskStatus status
    );

    long countByOwner_IdAndPriority(
            Long ownerId,
            TaskPriority priority
    );

    long countByOwner_IdAndDueDateBeforeAndStatusNot(
            Long ownerId,
            LocalDate date,
            TaskStatus status
    );
}
