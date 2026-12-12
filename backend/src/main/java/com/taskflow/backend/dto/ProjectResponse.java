
package com.taskflow.backend.dto;

import java.time.Instant;

public record ProjectResponse(

    Long id,
    String name,
    String description,
    long totalTasks,
    long completedTasks,
    double completionPercentage,
    Instant createdAt,
    Instant updatedAt

) {
}
