package com.taskflow.backend.dto;

import com.taskflow.backend.entity.TaskStatus;
import com.taskflow.backend.entity.TaskPriority;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.ConstraintViolation;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class RequestValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private <T> Set<String> invalidFields(T request) {

        return validator.validate(request)
                .stream()
                .map(ConstraintViolation::getPropertyPath)
                .map(Object::toString)
                .collect(Collectors.toSet());
    }

    @Test
    void shouldAcceptValidRegistration() {

        assertTrue(invalidFields(new RegisterRequest(
                "Test User",
                "user@example.com",
                "Password123!"
        )).isEmpty());
    }

    @Test
    void shouldRejectBlankRegistrationFields() {

        assertEquals(
                Set.of("fullName", "email", "password"),
                invalidFields(new RegisterRequest("", "", ""))
        );
    }

    @Test
    void shouldRejectInvalidRegistrationEmail() {

        assertEquals(
                Set.of("email"),
                invalidFields(new RegisterRequest(
                        "Test User",
                        "invalid-email",
                        "Password123!"))
        );
    }

    @Test
    void shouldRejectShortRegistrationPassword() {

        assertEquals(
                Set.of("password"),
                invalidFields(new RegisterRequest(
                        "Test User",
                        "user@example.com",
                        "short"))
        );
    }

    @Test
    void shouldRejectLongRegistrationPassword() {

        assertEquals(
                Set.of("password"),
                invalidFields(new RegisterRequest(
                        "Test User",
                        "user@example.com",
                        "a".repeat(73)))
        );
    }

    @Test
    void shouldRejectLongFullName() {

        assertEquals(
                Set.of("fullName"),
                invalidFields(new RegisterRequest(
                        "a".repeat(151),
                        "user@example.com",
                        "Password123!"))
        );
    }

    @Test
    void shouldAcceptValidLogin() {

        assertTrue(invalidFields(new LoginRequest(
                "user@example.com",
                "Password123!"
        )).isEmpty());
    }

    @Test
    void shouldRejectInvalidLoginEmail() {

        assertEquals(
                Set.of("email"),
                invalidFields(new LoginRequest(
                        "invalid-email",
                        "Password123!"))
        );
    }

    @Test
    void shouldRejectBlankLoginPassword() {

        assertEquals(
                Set.of("password"),
                invalidFields(new LoginRequest(
                        "user@example.com",
                        " "))
        );
    }

    @Test
    void shouldRejectLongLoginPassword() {

        assertEquals(
                Set.of("password"),
                invalidFields(new LoginRequest(
                        "user@example.com",
                        "a".repeat(73)))
        );
    }

    @Test
    void shouldAcceptValidTask() {

        assertTrue(invalidFields(new TaskRequest(
                "Test task",
                "Description",
                TaskStatus.TODO,
                TaskPriority.MEDIUM,
                null,
                1L
        )).isEmpty());
    }

    @Test
    void shouldAcceptUnassignedTask() {

        assertTrue(invalidFields(new TaskRequest(
                "Test task",
                null,
                TaskStatus.TODO,
                TaskPriority.MEDIUM,
                null,
                null
        )).isEmpty());
    }

    @Test
    void shouldRejectMissingRequiredTaskFields() {

        assertEquals(
                Set.of("title", "status", "priority"),
                invalidFields(new TaskRequest(
                        " ", null, null, null, null, null))
        );
    }

    @Test
    void shouldRejectLongTaskTitle() {

        assertEquals(
                Set.of("title"),
                invalidFields(new TaskRequest(
                        "a".repeat(151),
                        null,
                        TaskStatus.TODO,
                        TaskPriority.MEDIUM,
                        null,
                        null))
        );
    }

    @Test
    void shouldRejectLongTaskDescription() {

        assertEquals(
                Set.of("description"),
                invalidFields(new TaskRequest(
                        "Test task",
                        "a".repeat(2001),
                        TaskStatus.TODO,
                        TaskPriority.MEDIUM,
                        null,
                        null))
        );
    }

    @Test
    void shouldRejectNegativeProjectId() {

        assertEquals(
                Set.of("projectId"),
                invalidFields(new TaskRequest(
                        "Test task",
                        null,
                        TaskStatus.TODO,
                        TaskPriority.MEDIUM,
                        null,
                        -1L))
        );
    }

    @Test
    void shouldRejectZeroProjectId() {

        assertEquals(
                Set.of("projectId"),
                invalidFields(new TaskRequest(
                        "Test task",
                        null,
                        TaskStatus.TODO,
                        TaskPriority.MEDIUM,
                        null,
                        0L))
        );
    }

    @Test
    void shouldAcceptValidProject() {

        assertTrue(invalidFields(new ProjectRequest(
                "Test project",
                "Description"
        )).isEmpty());
    }

    @Test
    void shouldRejectBlankProjectName() {

        assertEquals(
                Set.of("name"),
                invalidFields(new ProjectRequest(" ", null))
        );
    }

    @Test
    void shouldRejectLongProjectName() {

        assertEquals(
                Set.of("name"),
                invalidFields(new ProjectRequest(
                        "a".repeat(151), null))
        );
    }

    @Test
    void shouldRejectLongProjectDescription() {

        assertEquals(
                Set.of("description"),
                invalidFields(new ProjectRequest(
                        "Test project",
                        "a".repeat(2001)))
        );
    }
}
