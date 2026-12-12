
package com.taskflow.backend.dto;

import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;

import java.time.LocalDate;
import java.time.Instant;

public record TaskResponse(

    Long id,
    String title,
    String description,
    TaskStatus status,
    TaskPriority priority,
    LocalDate dueDate,
    Long projectId,
    String projectName,
    Instant createdAt,
    Instant updatedAt

) {
}
