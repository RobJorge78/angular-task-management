package com.taskflow.backend.dto;

import java.util.List;

public record AuthResponse(

    String accessToken,
    String tokenType,
    long expiresIn,
    Long userId,
    String fullName,
    String email,
    List<String> roles

) {
}