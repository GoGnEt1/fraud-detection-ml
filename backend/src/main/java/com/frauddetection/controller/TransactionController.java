package com.frauddetection.controller;

import com.frauddetection.dto.TransactionRequest;
import com.frauddetection.dto.TransactionResponse;
import com.frauddetection.entity.Transaction;
import com.frauddetection.service.TransactionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final TransactionService transactionService;

    @GetMapping
    public ResponseEntity<Page<TransactionResponse>> getAll(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false)    String status) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        if (status != null) {
            return ResponseEntity.ok(transactionService.findByStatus(
                    Transaction.TransactionStatus.valueOf(status.toUpperCase()), pageable));
        }
        return ResponseEntity.ok(transactionService.findAll(pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TransactionResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(transactionService.findById(id));
    }

    @GetMapping("/fraud")
    public ResponseEntity<Page<TransactionResponse>> getFraudulent(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(transactionService.findFraudulent(
                PageRequest.of(page, size, Sort.by("fraudProbability").descending())));
    }

    @PostMapping("/analyze")
    @PreAuthorize("hasAnyRole('ADMIN', 'ANALYST')")
    public ResponseEntity<TransactionResponse> analyze(@Valid @RequestBody TransactionRequest req) {
        return ResponseEntity.ok(transactionService.analyze(req));
    }

    @GetMapping("/{id}/explain")
    public ResponseEntity<Map<String, Object>> explain(@PathVariable Long id) {
        return ResponseEntity.ok(transactionService.explain(id));
    }
}
