package com.taskflow.backend.service;

import com.taskflow.backend.dto.AuthResponse;
import com.taskflow.backend.dto.LoginRequest;
import com.taskflow.backend.dto.RegisterRequest;
import com.taskflow.backend.entity.Role;
import com.taskflow.backend.entity.User;
import com.taskflow.backend.repository.RoleRepository;
import com.taskflow.backend.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private JwtService jwtService;

    @Mock
    private Authentication authentication;

    @InjectMocks
    private AuthService authService;

    private Role userRole;
    private User user;

    private static final String EMAIL = "user@example.com";
    private static final String PASSWORD = "ExamplePassword123!";

    @BeforeEach
    void setUp() {

        userRole = new Role();
        userRole.setName("ROLE_USER");

        user = new User();
        user.setFullName("Test User");
        user.setEmail(EMAIL);
        user.setPasswordHash("encoded-password");
        user.setEnabled(true);
        user.setRoles(Set.of(userRole));
    }

    private RegisterRequest registration() {
        return new RegisterRequest(
                " Test User ",
                " USER@example.com ",
                PASSWORD
        );
    }

    private void mockToken() {
        when(jwtService.generateToken(authentication))
                .thenReturn("test-jwt");

        when(jwtService.getExpirationSeconds())
                .thenReturn(3600L);
    }

    @Test
    void shouldRegisterUserSuccessfully() {

        when(roleRepository.findByName("ROLE_USER"))
                .thenReturn(Optional.of(userRole));

        when(passwordEncoder.encode(PASSWORD))
                .thenReturn("encoded-password");

        when(userRepository.saveAndFlush(any(User.class)))
                .thenAnswer(invocation -> {

                    User saved = invocation.getArgument(0);

                    assertEquals("Test User", saved.getFullName());
                    assertEquals(EMAIL, saved.getEmail());
                    assertEquals("encoded-password",
                            saved.getPasswordHash());

                    assertNotEquals(PASSWORD,
                            saved.getPasswordHash());

                    assertTrue(saved.isEnabled());
                    assertEquals(Set.of(userRole), saved.getRoles());

                    return saved;
                });

        when(authenticationManager.authenticate(any()))
                .thenReturn(authentication);

        mockToken();

        AuthResponse response =
                authService.register(registration());

        assertEquals("test-jwt", response.accessToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(3600L, response.expiresIn());
        assertEquals(EMAIL, response.email());
        assertEquals("Test User", response.fullName());
        assertEquals(List.of("ROLE_USER"), response.roles());

        verify(userRepository).existsByEmailIgnoreCase(EMAIL);
        verify(passwordEncoder).encode(PASSWORD);

        verify(authenticationManager).authenticate(
                argThat(request ->
                        EMAIL.equals(request.getName())
                        && PASSWORD.equals(request.getCredentials()))
        );
    }

    @Test
    void shouldRejectDuplicateEmail() {

        when(userRepository.existsByEmailIgnoreCase(EMAIL))
                .thenReturn(true);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(registration())
        );

        assertEquals(HttpStatus.CONFLICT,
                exception.getStatusCode());

        verify(userRepository, never())
                .saveAndFlush(any(User.class));

        verifyNoInteractions(passwordEncoder, jwtService);
    }

    @Test
    void shouldRejectRegistrationWhenDefaultRoleIsMissing() {

        when(roleRepository.findByName("ROLE_USER"))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalStateException.class,
                () -> authService.register(registration())
        );

        verify(userRepository, never())
                .saveAndFlush(any(User.class));
    }

    @Test
    void shouldHandleRegistrationDatabaseConflict() {

        when(roleRepository.findByName("ROLE_USER"))
                .thenReturn(Optional.of(userRole));

        when(passwordEncoder.encode(PASSWORD))
                .thenReturn("encoded-password");

        when(userRepository.saveAndFlush(any(User.class)))
                .thenThrow(new DataIntegrityViolationException(
                        "Duplicate email"));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(registration())
        );

        assertEquals(HttpStatus.CONFLICT,
                exception.getStatusCode());

        verifyNoInteractions(authenticationManager, jwtService);
    }

    @Test
    void shouldRejectRegistrationPasswordOver72Bytes() {

        RegisterRequest request = new RegisterRequest(
                "Test User",
                EMAIL,
                "\u00E9".repeat(37)
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(request)
        );

        assertEquals(HttpStatus.BAD_REQUEST,
                exception.getStatusCode());

        verifyNoInteractions(userRepository, passwordEncoder);
    }

    @Test
    void shouldLoginSuccessfully() {

        when(authenticationManager.authenticate(any()))
                .thenReturn(authentication);

        when(authentication.getName()).thenReturn(EMAIL);

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.of(user));

        mockToken();

        AuthResponse response = authService.login(
                new LoginRequest(" USER@example.com ", PASSWORD)
        );

        assertEquals("test-jwt", response.accessToken());
        assertEquals(EMAIL, response.email());
        assertEquals(List.of("ROLE_USER"), response.roles());

        verify(authenticationManager).authenticate(
                argThat(request ->
                        EMAIL.equals(request.getName())
                        && PASSWORD.equals(request.getCredentials()))
        );
    }

    @Test
    void shouldReturnSortedRoles() {

        Role adminRole = new Role();
        adminRole.setName("ROLE_ADMIN");

        user.setRoles(Set.of(userRole, adminRole));

        when(authenticationManager.authenticate(any()))
                .thenReturn(authentication);

        when(authentication.getName()).thenReturn(EMAIL);

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.of(user));

        mockToken();

        AuthResponse response = authService.login(
                new LoginRequest(EMAIL, PASSWORD)
        );

        assertEquals(
                List.of("ROLE_ADMIN", "ROLE_USER"),
                response.roles()
        );
    }

    @Test
    void shouldRejectInvalidCredentials() {

        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException(
                        "Invalid credentials"));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        new LoginRequest(EMAIL, "wrong-password"))
        );

        assertEquals(HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(jwtService);
    }

    @Test
    void shouldRejectDisabledAccount() {

        when(authenticationManager.authenticate(any()))
                .thenThrow(new DisabledException("Disabled"));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        new LoginRequest(EMAIL, PASSWORD))
        );

        assertEquals(HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(jwtService);
    }

    @Test
    void shouldRejectMissingAuthenticatedUser() {

        when(authenticationManager.authenticate(any()))
                .thenReturn(authentication);

        when(authentication.getName()).thenReturn(EMAIL);

        when(userRepository.findByEmailIgnoreCase(EMAIL))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        new LoginRequest(EMAIL, PASSWORD))
        );

        assertEquals(HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(jwtService);
    }

    @Test
    void shouldRejectLoginPasswordOver72Bytes() {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        new LoginRequest(
                                EMAIL,
                                "\u00E9".repeat(37)))
        );

        assertEquals(HttpStatus.BAD_REQUEST,
                exception.getStatusCode());

        verifyNoInteractions(authenticationManager, jwtService);
    }
}
