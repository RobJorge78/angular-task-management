package com.taskflow.backend.integration;

import com.taskflow.backend.dto.*;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.entity.User;
import com.taskflow.backend.repository.UserRepository;
import com.taskflow.backend.service.AuthService;
import com.taskflow.backend.service.TaskService;
import com.taskflow.backend.service.ProjectService;
import com.taskflow.backend.service.DashboardService;
import com.taskflow.backend.exception.ResourceNotFoundException;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class PostgreSQLIntegrationTest extends PostgreSQLTestSupport {

    @Autowired
    private AuthService authService;

    @Autowired
    private TaskService taskService;

    @Autowired
    private ProjectService projectService;

    @Autowired
    private DashboardService dashboardService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String firstEmail;
    private String secondEmail;

    private static final String PASSWORD =
            "IntegrationPassword123!";

    @BeforeEach
    void setUp() {

        firstEmail = UUID.randomUUID()
                + "@taskflow.example";

        secondEmail = UUID.randomUUID()
                + "@taskflow.example";

        authService.register(new RegisterRequest(
                "First User", firstEmail, PASSWORD));

        authService.register(new RegisterRequest(
                "Second User", secondEmail, PASSWORD));

        authenticate(firstEmail);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticate(String email) {

        SecurityContextHolder.getContext()
                .setAuthentication(
                        new UsernamePasswordAuthenticationToken(
                                email,
                                null,
                                List.of(new SimpleGrantedAuthority(
                                        "ROLE_USER"))
                        )
                );
    }

    private TaskRequest taskRequest(
            String title,
            TaskStatus status,
            Long projectId) {

        return new TaskRequest(
                title,
                "Integration test description",
                status,
                TaskPriority.HIGH,
                null,
                projectId
        );
    }

    private ProjectResponse createProject(String name) {

        return projectService.createProject(
                new ProjectRequest(name, "Test description"));
    }

    @Test
    void shouldApplyAllFlywayMigrations() {

        Integer migrations = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM flyway_schema_history
                WHERE success = TRUE
                AND version IN ('1', '2', '3', '4')
                """,
                Integer.class
        );

        assertEquals(4, migrations);
    }

    @Test
    void shouldSeedRequiredRoles() {

        List<String> roles = jdbcTemplate.queryForList(
                "SELECT name FROM roles ORDER BY name",
                String.class
        );

        assertEquals(
                List.of("ROLE_ADMIN", "ROLE_USER"),
                roles
        );
    }

    @Test
    void shouldPersistRegisteredUserWithHashedPassword() {

        User user = userRepository
                .findByEmailIgnoreCase(firstEmail)
                .orElseThrow();

        assertNotNull(user.getId());
        assertTrue(user.isEnabled());
        assertNotEquals(PASSWORD, user.getPasswordHash());

        assertTrue(passwordEncoder.matches(
                PASSWORD, user.getPasswordHash()));

        assertEquals(
                List.of("ROLE_USER"),
                user.getRoles().stream()
                        .map(role -> role.getName())
                        .toList()
        );
    }

    @Test
    void shouldLoginWithPersistedCredentials() {

        AuthResponse response = authService.login(
                new LoginRequest(firstEmail, PASSWORD));

        assertNotNull(response.accessToken());
        assertFalse(response.accessToken().isBlank());
        assertNotNull(response.userId());
        assertEquals(firstEmail, response.email());
        assertEquals("Bearer", response.tokenType());
    }

    @Test
    void shouldRejectDuplicateRegistration() {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(
                        new RegisterRequest(
                                "Duplicate User",
                                firstEmail,
                                PASSWORD))
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode());
    }

    @Test
    void shouldRejectIncorrectPassword() {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        new LoginRequest(
                                firstEmail,
                                "IncorrectPassword"))
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());
    }

    @Test
    void shouldPersistTaskCreation() {

        TaskResponse created = taskService.createTask(
                taskRequest("Persisted task",
                        TaskStatus.TODO, null));

        TaskResponse retrieved =
                taskService.getTaskById(created.id());

        assertNotNull(created.id());
        assertEquals("Persisted task", retrieved.title());
        assertEquals(TaskStatus.TODO, retrieved.status());
        assertEquals(TaskPriority.HIGH, retrieved.priority());
        assertNotNull(retrieved.createdAt());
    }

    @Test
    void shouldPersistTaskUpdate() {

        TaskResponse created = taskService.createTask(
                taskRequest("Original title",
                        TaskStatus.TODO, null));

        taskService.updateTask(
                created.id(),
                taskRequest("Updated title",
                        TaskStatus.COMPLETED, null));

        TaskResponse retrieved =
                taskService.getTaskById(created.id());

        assertEquals("Updated title", retrieved.title());
        assertEquals(
                TaskStatus.COMPLETED, retrieved.status());
    }

    @Test
    void shouldPersistTaskDeletion() {

        TaskResponse created = taskService.createTask(
                taskRequest("Delete task",
                        TaskStatus.TODO, null));

        taskService.deleteTask(created.id());

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.getTaskById(created.id()));
    }

    @Test
    void shouldPersistProjectCreationAndUpdate() {

        ProjectResponse project =
                createProject("Original project");

        projectService.updateProject(
                project.id(),
                new ProjectRequest(
                        "Updated project",
                        "Updated description"));

        ProjectResponse retrieved =
                projectService.getProjectById(project.id());

        assertEquals("Updated project", retrieved.name());
        assertEquals(
                "Updated description",
                retrieved.description());
    }

    @Test
    void shouldPersistProjectDeletion() {

        ProjectResponse project =
                createProject("Delete project");

        projectService.deleteProject(project.id());

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.getProjectById(project.id()));
    }

    @Test
    void shouldPersistTaskProjectRelationship() {

        ProjectResponse project =
                createProject("Assigned project");

        TaskResponse task = taskService.createTask(
                taskRequest("Assigned task",
                        TaskStatus.TODO, project.id()));

        TaskResponse retrieved =
                taskService.getTaskById(task.id());

        assertEquals(project.id(), retrieved.projectId());
        assertEquals(
                "Assigned project", retrieved.projectName());
    }

    @Test
    void shouldUnassignTasksWhenProjectIsDeleted() {

        ProjectResponse project =
                createProject("Temporary project");

        TaskResponse task = taskService.createTask(
                taskRequest("Retained task",
                        TaskStatus.TODO, project.id()));

        projectService.deleteProject(project.id());

        TaskResponse retrieved =
                taskService.getTaskById(task.id());

        assertNull(retrieved.projectId());
        assertNull(retrieved.projectName());
        assertEquals("Retained task", retrieved.title());
    }

    @Test
    void shouldIsolateTaskListsByOwner() {

        TaskResponse firstTask = taskService.createTask(
                taskRequest("First user task",
                        TaskStatus.TODO, null));

        authenticate(secondEmail);

        TaskResponse secondTask = taskService.createTask(
                taskRequest("Second user task",
                        TaskStatus.TODO, null));

        assertEquals(
                List.of(secondTask.id()),
                taskService.getAllTasks().stream()
                        .map(TaskResponse::id)
                        .toList());

        authenticate(firstEmail);

        assertEquals(
                List.of(firstTask.id()),
                taskService.getAllTasks().stream()
                        .map(TaskResponse::id)
                        .toList());
    }

    @Test
    void shouldIsolateProjectListsByOwner() {

        ProjectResponse firstProject =
                createProject("First user project");

        authenticate(secondEmail);

        ProjectResponse secondProject =
                createProject("Second user project");

        assertEquals(
                List.of(secondProject.id()),
                projectService.getAllProjects().stream()
                        .map(ProjectResponse::id)
                        .toList());

        authenticate(firstEmail);

        assertEquals(
                List.of(firstProject.id()),
                projectService.getAllProjects().stream()
                        .map(ProjectResponse::id)
                        .toList());
    }

    @Test
    void shouldRejectCrossOwnerTaskOperations() {

        TaskResponse task = taskService.createTask(
                taskRequest("Private task",
                        TaskStatus.TODO, null));

        authenticate(secondEmail);

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.getTaskById(task.id()));

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.updateTask(
                        task.id(),
                        taskRequest("Unauthorized update",
                                TaskStatus.COMPLETED, null)));

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.deleteTask(task.id()));

        authenticate(firstEmail);

        TaskResponse unchanged =
                taskService.getTaskById(task.id());

        assertEquals("Private task", unchanged.title());
        assertEquals(TaskStatus.TODO, unchanged.status());
    }

    @Test
    void shouldRejectCrossOwnerProjectOperations() {

        ProjectResponse project =
                createProject("Private project");

        authenticate(secondEmail);

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.getProjectById(project.id()));

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.updateProject(
                        project.id(),
                        new ProjectRequest(
                                "Unauthorized update", null)));

        assertThrows(
                ResourceNotFoundException.class,
                () -> projectService.deleteProject(project.id()));

        authenticate(firstEmail);

        assertEquals(
                "Private project",
                projectService.getProjectById(project.id()).name());
    }

    @Test
    void shouldRejectTaskCreationWithForeignProject() {

        ProjectResponse project =
                createProject("Private project");

        authenticate(secondEmail);

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.createTask(
                        taskRequest("Unauthorized task",
                                TaskStatus.TODO, project.id())));

        assertTrue(taskService.getAllTasks().isEmpty());
    }

    @Test
    void shouldRollbackUnauthorizedProjectAssignment() {

        ProjectResponse ownProject =
                createProject("Own project");

        TaskResponse task = taskService.createTask(
                taskRequest("Original task",
                        TaskStatus.TODO, ownProject.id()));

        authenticate(secondEmail);

        ProjectResponse foreignProject =
                createProject("Foreign project");

        authenticate(firstEmail);

        assertThrows(
                ResourceNotFoundException.class,
                () -> taskService.updateTask(
                        task.id(),
                        taskRequest("Unauthorized change",
                                TaskStatus.COMPLETED,
                                foreignProject.id())));

        TaskResponse unchanged =
                taskService.getTaskById(task.id());

        assertEquals("Original task", unchanged.title());
        assertEquals(TaskStatus.TODO, unchanged.status());
        assertEquals(ownProject.id(), unchanged.projectId());
    }

    @Test
    void shouldCalculateProjectCompletionFromDatabase() {

        ProjectResponse project =
                createProject("Progress project");

        taskService.createTask(
                taskRequest("Completed task",
                        TaskStatus.COMPLETED, project.id()));

        taskService.createTask(
                taskRequest("Outstanding task",
                        TaskStatus.TODO, project.id()));

        ProjectResponse retrieved =
                projectService.getProjectById(project.id());

        assertEquals(2L, retrieved.totalTasks());
        assertEquals(1L, retrieved.completedTasks());
        assertEquals(
                50.0, retrieved.completionPercentage(), 0.001);
    }

    @Test
    void shouldCalculateOwnerScopedDashboardStatistics() {

        ProjectResponse project =
                createProject("Dashboard project");

        taskService.createTask(
                taskRequest("Completed task",
                        TaskStatus.COMPLETED, project.id()));

        taskService.createTask(new TaskRequest(
                "Overdue task",
                null,
                TaskStatus.TODO,
                TaskPriority.HIGH,
                LocalDate.now(ZoneOffset.UTC).minusDays(1),
                project.id()
        ));

        taskService.createTask(new TaskRequest(
                "In progress task",
                null,
                TaskStatus.IN_PROGRESS,
                TaskPriority.LOW,
                LocalDate.now(ZoneOffset.UTC).plusDays(1),
                null
        ));

        authenticate(secondEmail);

        taskService.createTask(
                taskRequest("Other user's task",
                        TaskStatus.TODO, null));

        authenticate(firstEmail);

        DashboardSummaryResponse summary =
                dashboardService.getSummary();

        assertEquals(3L, summary.totalTasks());
        assertEquals(1L, summary.completedTasks());
        assertEquals(2L, summary.outstandingTasks());
        assertEquals(1L, summary.overdueTasks());
        assertEquals(1L, summary.todoTasks());
        assertEquals(1L, summary.inProgressTasks());
        assertEquals(1L, summary.lowPriorityTasks());
        assertEquals(0L, summary.mediumPriorityTasks());
        assertEquals(2L, summary.highPriorityTasks());
        assertEquals(1L, summary.totalProjects());

        assertEquals(
                100.0 / 3,
                summary.completionPercentage(),
                0.001);
    }

    @Test
    void shouldExcludeCompletedTasksFromOverdueCount() {

        taskService.createTask(new TaskRequest(
                "Completed overdue task",
                null,
                TaskStatus.COMPLETED,
                TaskPriority.MEDIUM,
                LocalDate.now(ZoneOffset.UTC).minusDays(5),
                null
        ));

        DashboardSummaryResponse summary =
                dashboardService.getSummary();

        assertEquals(1L, summary.completedTasks());
        assertEquals(0L, summary.overdueTasks());
        assertEquals(
                100.0, summary.completionPercentage(), 0.001);
    }
}
