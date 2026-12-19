package com.taskflow.backend.config;

import com.taskflow.backend.integration.PostgreSQLTestSupport;

import com.taskflow.backend.entity.User;
import com.taskflow.backend.entity.Role;
import com.taskflow.backend.repository.UserRepository;
import com.taskflow.backend.repository.ProjectRepository;
import com.taskflow.backend.repository.TaskRepository;
import com.taskflow.backend.entity.TaskStatus;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class AdminSecurityTest extends PostgreSQLTestSupport {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private FilterChainProxy securityFilterChain;

    @Autowired
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private ProjectRepository projectRepository;

    @MockitoBean
    private TaskRepository taskRepository;

    private MockMvc mockMvc;

    private static final String EMAIL = "admin-test@taskflow.example";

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

        return jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    private void configureAccount(
            String roleName,
            boolean enabled) {

        User user = mock(User.class);
        Role role = mock(Role.class);

        when(user.isEnabled()).thenReturn(enabled);
        when(role.getName()).thenReturn(roleName);
        when(user.getRoles()).thenReturn(Set.of(role));

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.of(user));
    }

    @Test
    void shouldRejectUnauthenticatedAdminRequest()
            throws Exception {

        mockMvc.perform(get("/api/admin/summary"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(
                projectRepository,
                taskRepository
        );
    }

    @Test
    void shouldRejectRegularUser()
            throws Exception {

        mockMvc.perform(
                get("/api/admin/summary")
                        .header(
                                "Authorization",
                                "Bearer " + token("ROLE_USER")
                        )
        ).andExpect(status().isForbidden());

        verifyNoInteractions(
                projectRepository,
                taskRepository
        );
    }

    @Test
    void shouldAllowAdministrator()
            throws Exception {

        configureAccount("ROLE_ADMIN", true);

        when(userRepository.count()).thenReturn(5L);
        when(projectRepository.count()).thenReturn(8L);
        when(taskRepository.count()).thenReturn(20L);

        when(taskRepository.countByStatus(TaskStatus.COMPLETED))
                .thenReturn(12L);

        mockMvc.perform(
                get("/api/admin/summary")
                        .header(
                                "Authorization",
                                "Bearer " + token("ROLE_ADMIN")
                        )
        )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(5))
                .andExpect(jsonPath("$.totalProjects").value(8))
                .andExpect(jsonPath("$.totalTasks").value(20))
                .andExpect(jsonPath("$.completedTasks").value(12));
    }

    @Test
    void shouldRejectAdministratorWithRevokedRole()
            throws Exception {

        configureAccount("ROLE_USER", true);

        mockMvc.perform(
                get("/api/admin/summary")
                        .header(
                                "Authorization",
                                "Bearer " + token("ROLE_ADMIN")
                        )
        ).andExpect(status().isForbidden());

        verifyNoInteractions(
                projectRepository,
                taskRepository
        );
    }

    @Test
    void shouldRejectDisabledAdministrator()
            throws Exception {

        configureAccount("ROLE_ADMIN", false);

        mockMvc.perform(
                get("/api/admin/summary")
                        .header(
                                "Authorization",
                                "Bearer " + token("ROLE_ADMIN")
                        )
        ).andExpect(status().isUnauthorized());

        verifyNoInteractions(
                projectRepository,
                taskRepository
        );
    }

    @Test
    void shouldRejectUnsupportedAdminOperation()
            throws Exception {

        mockMvc.perform(
                post("/api/admin/summary")
                        .header(
                                "Authorization",
                                "Bearer " + token("ROLE_ADMIN")
                        )
        ).andExpect(status().isForbidden());

        verifyNoInteractions(
                projectRepository,
                taskRepository
        );
    }
}

