package com.taskflow.backend.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI taskFlowOpenAPI() {

        return new OpenAPI()
                .info(new Info()
                        .title("TaskFlow REST API")
                        .version("1.0.0")
                        .description(
                                "REST API for managing private tasks, "
                                + "projects, dashboard statistics, "
                                + "authentication and administration."
                        ))
                .servers(List.of(
                        new Server()
                                .url("/")
                                .description("Current application server")
                ))
                .components(new Components()
                        .addSecuritySchemes(
                                "bearerAuth",
                                new SecurityScheme()
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")
                                        .description(
                                                "Enter the access token "
                                                + "received after login."
                                        )
                        ));
    }
}