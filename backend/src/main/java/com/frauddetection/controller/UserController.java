package com.frauddetection.controller;

import com.frauddetection.dto.ChangePasswordRequest;
import com.frauddetection.dto.UpdateActiveRequest;
import com.frauddetection.dto.UpdateRoleRequest;
import com.frauddetection.dto.UserResponse;
import com.frauddetection.entity.User;
import com.frauddetection.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // ── Profil personnel — n'importe quel compte authentifié ────────
    // Déclaré AVANT les routes /{id} pour éviter que Spring ne tente de
    // parser "me" comme un Long et renvoie une 400 au lieu de matcher ici.

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(Authentication auth) {
        return ResponseEntity.ok(userService.me(auth.getName()));
    }

    @PatchMapping("/me/password")
    public ResponseEntity<Void> changeOwnPassword(Authentication auth,
                                                   @RequestBody ChangePasswordRequest request) {
        userService.changeOwnPassword(auth.getName(), request.getCurrentPassword(), request.getNewPassword());
        return ResponseEntity.noContent().build();
    }

    // ── Administration — réservé SUPER_ADMIN (pas même ADMIN) ───────

    @GetMapping
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<Page<UserResponse>> findAll(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "50") int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(userService.findAll(pageable));
    }

    @PatchMapping("/{id}/active")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<UserResponse> setActive(@PathVariable Long id,
                                                   @RequestBody UpdateActiveRequest request,
                                                   Authentication auth) {
        return ResponseEntity.ok(userService.setActive(id, request.isActive(), auth.getName()));
    }

    @PatchMapping("/{id}/role")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<UserResponse> setRole(@PathVariable Long id,
                                                 @RequestBody UpdateRoleRequest request,
                                                 Authentication auth) {
        User.Role role;
        try {
            role = User.Role.valueOf(request.getRole().trim().toUpperCase());
        } catch (IllegalArgumentException | NullPointerException ex) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(userService.setRole(id, role, auth.getName()));
    }
}
