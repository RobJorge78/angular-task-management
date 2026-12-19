package com.taskflow.backend.integration;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TaskSearchIntegrationTest extends PostgreSQLTestSupport {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private FilterChainProxy securityFilterChain;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private MockMvc mockMvc;

    private String firstEmail;
    private String secondEmail;

    private String firstAuthorization;
    private String secondAuthorization;

    private Long firstProjectId;
    private Long secondProjectId;

    @BeforeAll
    void setUp() throws Exception {

        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .addFilters(securityFilterChain)
                .build();

        String suffix = UUID.randomUUID().toString();

        firstEmail = "search-a-" + suffix + "@example.com";
        secondEmail = "search-b-" + suffix + "@example.com";

        firstAuthorization = register(firstEmail);
        secondAuthorization = register(secondEmail);

        firstProjectId = createProject(
                firstAuthorization, "First search project");

        secondProjectId = createProject(
                secondAuthorization, "Second search project");

        createTask(
                firstAuthorization,
                "Alpha launch",
                "Prepare release documentation",
                "TODO", "HIGH", firstProjectId
        );

        createTask(
                firstAuthorization,
                "Beta build",
                "Finish frontend implementation",
                "COMPLETED", "LOW", null
        );

        createTask(
                firstAuthorization,
                "Gamma review",
                "Review API implementation",
                "IN_PROGRESS", "MEDIUM", firstProjectId
        );

        createTask(
                firstAuthorization,
                "Literal 100%_complete",
                "Test literal search characters",
                "TODO", "MEDIUM", null
        );

        createTask(
                secondAuthorization,
                "Alpha private task",
                "Private release documentation",
                "TODO", "HIGH", secondProjectId
        );
    }

    @AfterAll
    void cleanUp() {

        if (firstEmail == null || secondEmail == null) {
            return;
        }

        jdbcTemplate.update("""
                DELETE FROM tasks
                WHERE owner_id IN (
                    SELECT id FROM users WHERE email IN (?, ?)
                )
                """, firstEmail, secondEmail);

        jdbcTemplate.update("""
                DELETE FROM projects
                WHERE owner_id IN (
                    SELECT id FROM users WHERE email IN (?, ?)
                )
                """, firstEmail, secondEmail);

        jdbcTemplate.update("""
                DELETE FROM users WHERE email IN (?, ?)
                """, firstEmail, secondEmail);
    }

    @Test
    void shouldReturnOnlyCurrentUsersTasks() throws Exception {

        search(firstAuthorization)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.content.length()").value(4));

        search(secondAuthorization)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Alpha private task"));
    }

    @Test
    void shouldSearchTitleAndDescriptionIgnoringCase()
            throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("search", "ALPHA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Alpha launch"));

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("search", "DOCUMENTATION"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Alpha launch"));
    }

    @Test
    void shouldCombineSearchAndFilters() throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("search", "alpha")
                        .param("status", "TODO")
                        .param("priority", "HIGH")
                        .param("projectId", firstProjectId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Alpha launch"));
    }

    @Test
    void shouldTreatWildcardsAsLiteralCharacters()
            throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("search", "%_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Literal 100%_complete"));
    }

    @Test
    void shouldPaginateAndSortResults() throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("sortBy", "title")
                        .param("direction", "asc")
                        .param("page", "0")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Alpha launch"))
                .andExpect(jsonPath("$.content[1].title")
                        .value("Beta build"));

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("sortBy", "title")
                        .param("direction", "asc")
                        .param("page", "1")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.content[0].title")
                        .value("Gamma review"))
                .andExpect(jsonPath("$.content[1].title")
                        .value("Literal 100%_complete"));

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("sortBy", "title")
                        .param("direction", "desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title")
                        .value("Literal 100%_complete"));

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("page", "5")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.totalElements").value(4));
    }

    @Test
    void shouldFilterUnassignedTasks() throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("unassigned", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void shouldNotExposeAnotherUsersProjectTasks()
            throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("projectId", secondProjectId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.content.length()").value(0));
    }

    @Test
    void shouldRejectInvalidSearchParameters()
            throws Exception {

        assertInvalidParameter("page", "-1");
        assertInvalidParameter("size", "0");
        assertInvalidParameter("size", "101");
        assertInvalidParameter("sortBy", "owner");
        assertInvalidParameter("direction", "invalid");
        assertInvalidParameter("status", "UNKNOWN");
        assertInvalidParameter("priority", "UNKNOWN");
        assertInvalidParameter("projectId", "0");
        assertInvalidParameter("search", "a".repeat(201));

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param("projectId", firstProjectId.toString())
                        .param("unassigned", "true"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void shouldRejectUnauthenticatedSearch() throws Exception {

        mockMvc.perform(get("/api/tasks/search"))
                .andExpect(status().isUnauthorized());
    }

    private ResultActions search(String authorization)
            throws Exception {

        return mockMvc.perform(get("/api/tasks/search")
                .header("Authorization", authorization));
    }

    private void assertInvalidParameter(String name, String value)
            throws Exception {

        mockMvc.perform(get("/api/tasks/search")
                        .header("Authorization", firstAuthorization)
                        .param(name, value))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());
    }

    private String register(String email) throws Exception {

        String response = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "fullName": "Search Test User",
                                    "email": "%s",
                                    "password": "SearchTest123!"
                                }
                                """.formatted(email)))
                .andExpect(status().is2xxSuccessful())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = JsonPath.read(response, "$.accessToken");

        return "Bearer " + token;
    }

    private Long createProject(
            String authorization,
            String name) throws Exception {

        String response = mockMvc.perform(post("/api/projects")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "name": "%s",
                                    "description": "Search integration testing"
                                }
                                """.formatted(name)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        Number id = JsonPath.read(response, "$.id");

        return id.longValue();
    }

    private void createTask(
            String authorization,
            String title,
            String description,
            String statusValue,
            String priority,
            Long projectId) throws Exception {

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "title": "%s",
                                    "description": "%s",
                                    "status": "%s",
                                    "priority": "%s",
                                    "dueDate": null,
                                    "projectId": %s
                                }
                                """.formatted(
                                        title,
                                        description,
                                        statusValue,
                                        priority,
                                        projectId
                                )))
                .andExpect(status().isCreated());
    }
}