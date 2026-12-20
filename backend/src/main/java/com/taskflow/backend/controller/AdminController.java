package com.taskflow.backend.controller;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;

import com.taskflow.backend.dto.AdminSummaryResponse;
import com.taskflow.backend.service.AdminService;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@SecurityRequirement(name = "bearerAuth")
@RequestMapping("/api/admin")
@CrossOrigin(origins = "http://localhost:4200")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/summary")
    public AdminSummaryResponse getSummary() {
        return adminService.getSummary();
    }
}
