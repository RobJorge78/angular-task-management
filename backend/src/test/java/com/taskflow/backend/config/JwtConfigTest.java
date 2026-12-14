
package com.taskflow.backend.config;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.security.SecureRandom;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class JwtConfigTest {

    private JwtEncoder encoder;
    private JwtDecoder decoder;

    @BeforeEach
    void setUp() {

        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);

        SecretKey secretKey =
                new SecretKeySpec(key, "HmacSHA256");

        JwtConfig config = new JwtConfig();

        encoder = config.jwtEncoder(secretKey);
        decoder = config.jwtDecoder(secretKey);
    }

    private String createToken(
            String issuer,
            Instant issuedAt,
            Instant expiresAt) {

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject("test@taskflow.example")
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .build();

        JwsHeader header = JwsHeader
                .with(MacAlgorithm.HS256)
                .build();

        return encoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    @Test
    void acceptsValidToken() {

        Instant now = Instant.now();

        String token = createToken(
                "taskflow",
                now,
                now.plusSeconds(3600)
        );

        Jwt jwt = decoder.decode(token);

        assertEquals(
                "test@taskflow.example",
                jwt.getSubject()
        );
    }

    @Test
    void rejectsExpiredToken() {

        Instant now = Instant.now();

        String token = createToken(
                "taskflow",
                now.minusSeconds(7200),
                now.minusSeconds(3600)
        );

        assertThrows(
                JwtValidationException.class,
                () -> decoder.decode(token)
        );
    }

    @Test
    void rejectsIncorrectIssuer() {

        Instant now = Instant.now();

        String token = createToken(
                "incorrect-issuer",
                now,
                now.plusSeconds(3600)
        );

        assertThrows(
                JwtValidationException.class,
                () -> decoder.decode(token)
        );
    }
}
