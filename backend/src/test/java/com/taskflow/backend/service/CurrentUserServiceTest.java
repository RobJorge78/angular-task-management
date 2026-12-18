
package com.taskflow.backend.service;

import com.taskflow.backend.entity.User;
import com.taskflow.backend.repository.UserRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CurrentUserServiceTest {

    private UserRepository userRepository;
    private CurrentUserService currentUserService;
    private Authentication authentication;

    private final String email = "test@taskflow.example";

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();

        userRepository = mock(UserRepository.class);
        authentication = mock(Authentication.class);

        currentUserService =
                new CurrentUserService(userRepository);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateUser() {
        when(authentication.isAuthenticated())
                .thenReturn(true);

        when(authentication.getName())
                .thenReturn(email);

        SecurityContextHolder.getContext()
                .setAuthentication(authentication);
    }

    @Test
    void shouldReturnAuthenticatedUser() {

        authenticateUser();

        User user = mock(User.class);

        when(user.isEnabled()).thenReturn(true);

        when(userRepository.findByEmailIgnoreCase(email))
                .thenReturn(Optional.of(user));

        assertSame(user, currentUserService.getCurrentUser());
    }

    @Test
    void shouldReturnAuthenticatedUserId() {

        authenticateUser();

        User user = mock(User.class);

        when(user.isEnabled()).thenReturn(true);
        when(user.getId()).thenReturn(1L);

        when(userRepository.findByEmailIgnoreCase(email))
                .thenReturn(Optional.of(user));

        assertEquals(1L, currentUserService.getCurrentUserId());
    }

    @Test
    void shouldRejectMissingAuthentication() {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> currentUserService.getCurrentUser()
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldRejectUnauthenticatedUser() {

        when(authentication.isAuthenticated())
                .thenReturn(false);

        SecurityContextHolder.getContext()
                .setAuthentication(authentication);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> currentUserService.getCurrentUser()
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldRejectAnonymousAuthentication() {

        AnonymousAuthenticationToken anonymousAuthentication =
                new AnonymousAuthenticationToken(
                        "test-key",
                        "anonymousUser",
                        List.of(
                                new SimpleGrantedAuthority("ROLE_ANONYMOUS")
                        )
                );

        SecurityContextHolder.getContext()
                .setAuthentication(anonymousAuthentication);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> currentUserService.getCurrentUser()
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldRejectUserNotFound() {

        authenticateUser();

        when(userRepository.findByEmailIgnoreCase(email))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> currentUserService.getCurrentUser()
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectDisabledUser() {

        authenticateUser();

        User user = mock(User.class);

        when(user.isEnabled()).thenReturn(false);

        when(userRepository.findByEmailIgnoreCase(email))
                .thenReturn(Optional.of(user));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> currentUserService.getCurrentUser()
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }
}
