package com.frauddetection.controller;

import com.frauddetection.dto.DashboardStats;
import com.frauddetection.entity.Transaction;
import com.frauddetection.service.AlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/alerts")
@RequiredArgsConstructor
public class AlertController {

    private final AlertService alertService;

    @GetMapping
    public ResponseEntity<Page<DashboardStats.AlertResponse>> getAll(
            @RequestParam(defaultValue = "0")     int page,
            @RequestParam(defaultValue = "20")    int size,
            @RequestParam(defaultValue = "false") boolean unresolvedOnly,
            @RequestParam(required = false)       String severity) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());

        Transaction.RiskLevel severityFilter = null;
        if (severity != null && !severity.isBlank()) {
            try {
                severityFilter = Transaction.RiskLevel.valueOf(severity.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                return ResponseEntity.badRequest().build();
            }
        }

        return ResponseEntity.ok(alertService.find(unresolvedOnly, severityFilter, pageable));
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('ADMIN', 'ANALYST')")
    public ResponseEntity<DashboardStats.AlertResponse> resolve(@PathVariable Long id) {
        return ResponseEntity.ok(alertService.resolve(id));
    }
}
