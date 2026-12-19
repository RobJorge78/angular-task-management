package com.taskflow.backend.controller;

import com.taskflow.backend.integration.PostgreSQLTestSupport;

import com.taskflow.backend.dto.*;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.exception.ResourceNotFoundException;
import com.taskflow.backend.service.TaskService;
import com.taskflow.backend.service.ProjectService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.http.MediaType;

import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class ResourceApiTest extends PostgreSQLTestSupport {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private FilterChainProxy securityFilterChain;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private TaskService taskService;

    @MockitoBean
    private ProjectService projectService;

    private MockMvc mockMvc;
    private String authorization;

    private final TaskResponse task = new TaskResponse(
            1L,
            "Test task",
            "Description",
            TaskStatus.TODO,
            TaskPriority.HIGH,
            null,
            2L,
            "Test project",
            Instant.parse("2026-01-01T00:00:00Z"),
            Instant.parse("2026-01-01T00:00:00Z")
    );

    private final ProjectResponse project = new ProjectResponse(
            2L,
            "Test project",
            "Description",
            1L,
            0L,
            0.0,
            Instant.parse("2026-01-01T00:00:00Z"),
            Instant.parse("2026-01-01T00:00:00Z")
    );

    private static final String TASK_JSON = """
            {
              "title": "Test task",
              "description": "Description",
              "status": "TODO",
              "priority": "HIGH",
              "projectId": 2
            }
            """;

    private static final String PROJECT_JSON = """
            {
              "name": "Test project",
              "description": "Description"
            }
            """;

    @BeforeEach
    void setUp() {

        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .addFilters(securityFilterChain)
                .build();

        Instant now = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("taskflow")
                .subject("api-test@taskflow.example")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim("roles", List.of("ROLE_USER"))
                .build();

        JwsHeader header = JwsHeader
                .with(MacAlgorithm.HS256)
                .build();

        authorization = "Bearer " + jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    @Test
    void shouldListTasks() throws Exception {

        when(taskService.getAllTasks())
                .thenReturn(List.of(task));

        mockMvc.perform(get("/api/tasks")
                .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Test task"))
                .andExpect(jsonPath("$[0].status").value("TODO"))
                .andExpect(jsonPath("$[0].priority").value("HIGH"));
    }

    @Test
    void shouldRetrieveTask() throws Exception {

        when(taskService.getTaskById(1L)).thenReturn(task);

        mockMvc.perform(get("/api/tasks/1")
                .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.projectId").value(2));
    }

    @Test
    void shouldCreateTask() throws Exception {

        when(taskService.createTask(any(TaskRequest.class)))
                .thenReturn(task);

        mockMvc.perform(post("/api/tasks")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(TASK_JSON))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Test task"));

        verify(taskService).createTask(argThat(request ->
                "Test task".equals(request.title())
                && request.status() == TaskStatus.TODO
                && request.priority() == TaskPriority.HIGH
                && Long.valueOf(2L).equals(request.projectId())
        ));
    }

    @Test
    void shouldUpdateTask() throws Exception {

        when(taskService.updateTask(
                eq(1L), any(TaskRequest.class)))
                .thenReturn(task);

        mockMvc.perform(put("/api/tasks/1")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(TASK_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));

        verify(taskService)
                .updateTask(eq(1L), any(TaskRequest.class));
    }

    @Test
    void shouldDeleteTask() throws Exception {

        mockMvc.perform(delete("/api/tasks/1")
                .header("Authorization", authorization))
                .andExpect(status().isNoContent());

        verify(taskService).deleteTask(1L);
    }

    @Test
    void shouldReturnNotFoundForMissingTask() throws Exception {

        when(taskService.getTaskById(999L))
                .thenThrow(new ResourceNotFoundException(
                        "Task not found"));

        mockMvc.perform(get("/api/tasks/999")
                .header("Authorization", authorization))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldRejectInvalidTask() throws Exception {

        mockMvc.perform(post("/api/tasks")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title": ""}
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(taskService);
    }

    @Test
    void shouldRejectInvalidTaskStatus() throws Exception {

        mockMvc.perform(post("/api/tasks")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "title": "Test task",
                          "status": "INVALID",
                          "priority": "HIGH"
                        }
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(taskService);
    }

    @Test
    void shouldRejectMalformedJson() throws Exception {

        mockMvc.perform(post("/api/tasks")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{invalid-json"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(taskService);
    }

    @Test
    void shouldRejectUnauthenticatedTaskRequest()
            throws Exception {

        mockMvc.perform(get("/api/tasks"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(taskService);
    }

    @Test
    void shouldListProjects() throws Exception {

        when(projectService.getAllProjects())
                .thenReturn(List.of(project));

        mockMvc.perform(get("/api/projects")
                .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Test project"))
                .andExpect(jsonPath("$[0].totalTasks").value(1));
    }

    @Test
    void shouldRetrieveProject() throws Exception {

        when(projectService.getProjectById(2L))
                .thenReturn(project);

        mockMvc.perform(get("/api/projects/2")
                .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.completionPercentage").value(0.0));
    }

    @Test
    void shouldCreateProject() throws Exception {

        when(projectService.createProject(any(ProjectRequest.class)))
                .thenReturn(project);

        mockMvc.perform(post("/api/projects")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(PROJECT_JSON))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Test project"));

        verify(projectService).createProject(argThat(request ->
                "Test project".equals(request.name())
        ));
    }

    @Test
    void shouldUpdateProject() throws Exception {

        when(projectService.updateProject(
                eq(2L), any(ProjectRequest.class)))
                .thenReturn(project);

        mockMvc.perform(put("/api/projects/2")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content(PROJECT_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2));

        verify(projectService)
                .updateProject(eq(2L), any(ProjectRequest.class));
    }

    @Test
    void shouldDeleteProject() throws Exception {

        mockMvc.perform(delete("/api/projects/2")
                .header("Authorization", authorization))
                .andExpect(status().isNoContent());

        verify(projectService).deleteProject(2L);
    }

    @Test
    void shouldReturnNotFoundForMissingProject()
            throws Exception {

        when(projectService.getProjectById(999L))
                .thenThrow(new ResourceNotFoundException(
                        "Project not found"));

        mockMvc.perform(get("/api/projects/999")
                .header("Authorization", authorization))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldRejectInvalidProject() throws Exception {

        mockMvc.perform(post("/api/projects")
                .header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name": ""}
                        """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(projectService);
    }

    @Test
    void shouldRejectUnauthenticatedProjectRequest()
            throws Exception {

        mockMvc.perform(get("/api/projects"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(projectService);
    }
}

