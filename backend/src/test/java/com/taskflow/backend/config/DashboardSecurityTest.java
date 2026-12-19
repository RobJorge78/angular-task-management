package com.taskflow.backend.config;

import com.taskflow.backend.integration.PostgreSQLTestSupport;

import com.taskflow.backend.dto.DashboardSummaryResponse;
import com.taskflow.backend.dto.ProjectResponse;
import com.taskflow.backend.entity.User;
import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;
import com.taskflow.backend.repository.UserRepository;
import com.taskflow.backend.repository.TaskRepository;
import com.taskflow.backend.service.ProjectService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class DashboardSecurityTest extends PostgreSQLTestSupport {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private FilterChainProxy securityFilterChain;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private TaskRepository taskRepository;

    @MockitoBean
    private ProjectService projectService;

    private MockMvc mockMvc;

    private static final String EMAIL =
            "dashboard-test@taskflow.example";

    private static final Long OWNER_ID = 10L;

    @BeforeEach
    void setUp() {

        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .addFilters(securityFilterChain)
                .build();
    }

    private String token(String role) {

        Instant now = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("taskflow")
                .subject(EMAIL)
                .issuedAt(now)
                .expiresAt(now.plusSeconds(300))
                .claim("roles", List.of(role))
                .build();

        JwsHeader header = JwsHeader
                .with(MacAlgorithm.HS256)
                .build();

        return "Bearer " + jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    private void configureAccount(boolean enabled) {

        User user = mock(User.class);

        when(user.isEnabled()).thenReturn(enabled);
        when(user.getId()).thenReturn(OWNER_ID);

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.of(user));
    }

    @Test
    void shouldRejectUnauthenticatedDashboardRequest()
            throws Exception {

        mockMvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(taskRepository, projectService);
    }

    @Test
    void shouldRejectInvalidJwt() throws Exception {

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(taskRepository, projectService);
    }

    @Test
    void shouldRejectUnsupportedRole() throws Exception {

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_GUEST")))
                .andExpect(status().isForbidden());

        verifyNoInteractions(taskRepository, projectService);
    }

    @Test
    void shouldAllowRegularUserAndReturnStatistics()
            throws Exception {

        configureAccount(true);

        when(taskRepository.countByOwner_Id(OWNER_ID))
                .thenReturn(10L);

        when(taskRepository.countByOwner_IdAndStatus(
                OWNER_ID, TaskStatus.COMPLETED))
                .thenReturn(4L);

        when(taskRepository.countByOwner_IdAndStatus(
                OWNER_ID, TaskStatus.TODO))
                .thenReturn(3L);

        when(taskRepository.countByOwner_IdAndStatus(
                OWNER_ID, TaskStatus.IN_PROGRESS))
                .thenReturn(3L);

        when(taskRepository.countByOwner_IdAndPriority(
                OWNER_ID, TaskPriority.LOW))
                .thenReturn(2L);

        when(taskRepository.countByOwner_IdAndPriority(
                OWNER_ID, TaskPriority.MEDIUM))
                .thenReturn(5L);

        when(taskRepository.countByOwner_IdAndPriority(
                OWNER_ID, TaskPriority.HIGH))
                .thenReturn(3L);

        when(taskRepository
                .countByOwner_IdAndDueDateBeforeAndStatusNot(
                        eq(OWNER_ID),
                        any(LocalDate.class),
                        eq(TaskStatus.COMPLETED)))
                .thenReturn(2L);

        ProjectResponse project = new ProjectResponse(
                1L,
                "Test project",
                "Description",
                5L,
                2L,
                40.0,
                Instant.parse("2026-01-01T00:00:00Z"),
                Instant.parse("2026-01-01T00:00:00Z")
        );

        when(projectService.getAllProjects())
                .thenReturn(List.of(project));

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(10))
                .andExpect(jsonPath("$.completedTasks").value(4))
                .andExpect(jsonPath("$.outstandingTasks").value(6))
                .andExpect(jsonPath("$.overdueTasks").value(2))
                .andExpect(jsonPath("$.completionPercentage").value(40.0))
                .andExpect(jsonPath("$.todoTasks").value(3))
                .andExpect(jsonPath("$.inProgressTasks").value(3))
                .andExpect(jsonPath("$.lowPriorityTasks").value(2))
                .andExpect(jsonPath("$.mediumPriorityTasks").value(5))
                .andExpect(jsonPath("$.highPriorityTasks").value(3))
                .andExpect(jsonPath("$.totalProjects").value(1))
                .andExpect(jsonPath("$.projects[0].name").value("Test project"));

        verify(taskRepository).countByOwner_Id(OWNER_ID);

        verify(taskRepository, never()).count();
    }

    @Test
    void shouldAllowAdministratorPersonalDashboard()
            throws Exception {

        configureAccount(true);

        when(projectService.getAllProjects())
                .thenReturn(List.of());

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(0))
                .andExpect(jsonPath("$.totalProjects").value(0));

        verify(taskRepository).countByOwner_Id(OWNER_ID);
        verify(taskRepository, never()).count();
    }

    @Test
    void shouldReturnEmptyDashboard() throws Exception {

        configureAccount(true);

        when(projectService.getAllProjects())
                .thenReturn(List.of());

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(0))
                .andExpect(jsonPath("$.completedTasks").value(0))
                .andExpect(jsonPath("$.outstandingTasks").value(0))
                .andExpect(jsonPath("$.overdueTasks").value(0))
                .andExpect(jsonPath("$.completionPercentage").value(0.0))
                .andExpect(jsonPath("$.projects").isEmpty());
    }

    @Test
    void shouldRejectDisabledAccount() throws Exception {

        configureAccount(false);

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_USER")))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(taskRepository, projectService);
    }

    @Test
    void shouldRejectMissingAccount() throws Exception {

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.empty());

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", token("ROLE_USER")))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(taskRepository, projectService);
    }

    @Test
    void shouldRejectUnsupportedDashboardOperation()
            throws Exception {

        mockMvc.perform(post("/api/dashboard/summary")
                .header("Authorization", token("ROLE_USER")))
                .andExpect(status().isForbidden());

        verifyNoInteractions(taskRepository, projectService);
    }
}

