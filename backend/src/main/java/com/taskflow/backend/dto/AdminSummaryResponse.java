package com.taskflow.backend.dto;

public record AdminSummaryResponse(
        long totalUsers,
        long totalProjects,
        long totalTasks,
        long completedTasks
) {
}
