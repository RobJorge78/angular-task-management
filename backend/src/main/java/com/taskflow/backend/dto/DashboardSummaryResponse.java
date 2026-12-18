package com.taskflow.backend.dto;

import java.util.List;

public record DashboardSummaryResponse(
        long totalTasks,
        long completedTasks,
        long outstandingTasks,
        long overdueTasks,
        double completionPercentage,
        long todoTasks,
        long inProgressTasks,
        long lowPriorityTasks,
        long mediumPriorityTasks,
        long highPriorityTasks,
        long totalProjects,
        List<ProjectResponse> projects
) {
}
