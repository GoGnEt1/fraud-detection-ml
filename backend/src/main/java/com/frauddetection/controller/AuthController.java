package com.frauddetection.controller;

import com.frauddetection.dto.AuthResponse;
import com.frauddetection.dto.LoginRequest;
import com.frauddetection.dto.RegisterResponse;
import com.frauddetection.service.AuthService;
import jakarta.validation.Valid;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    // Accès direct sans identifiants (mode démo) — actif seulement si DEMO_MODE=true.
    @PostMapping("/demo")
    public ResponseEntity<AuthResponse> demo() {
        return ResponseEntity.ok(authService.demoLogin());
    }

    // Le rôle N'EST PLUS accepté depuis le client (faille corrigée : avant,
    // n'importe qui pouvait s'inscrire avec role=ADMIN). Tout nouveau compte
    // est VIEWER + inactif ; un SUPER_ADMIN doit ensuite l'activer.
    @PostMapping("/register")
    public ResponseEntity<RegisterResponse> register(@RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request.getUsername(), request.getPassword()));
    }

    @Data
    static class RegisterRequest {
        private String username;
        private String password;
    }
}
