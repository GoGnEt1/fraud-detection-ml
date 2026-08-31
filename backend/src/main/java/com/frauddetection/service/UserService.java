package com.frauddetection.service;

import com.frauddetection.dto.UserResponse;
import com.frauddetection.entity.User;
import com.frauddetection.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.NoSuchElementException;

@Service @RequiredArgsConstructor @Slf4j
public class UserService {

    private final UserRepository  userRepository;
    private final PasswordEncoder passwordEncoder;

    // ── Réservé SUPER_ADMIN ────────────────────────────────────────
    public Page<UserResponse> findAll(Pageable pageable) {
        return userRepository.findAll(pageable).map(UserResponse::from);
    }

    @Transactional
    public UserResponse setActive(Long targetId, boolean active, String actingUsername) {
        User target = getOrThrow(targetId);
        if (target.getUsername().equals(actingUsername)) {
            throw new AccessDeniedException("Impossible de modifier ton propre statut d'activation.");
        }
        target.setActive(active);
        userRepository.save(target);
        log.info("{} : compte {} par {}", target.getUsername(), active ? "activé" : "désactivé", actingUsername);
        return UserResponse.from(target);
    }

    @Transactional
    public UserResponse setRole(Long targetId, User.Role role, String actingUsername) {
        User target = getOrThrow(targetId);
        if (target.getUsername().equals(actingUsername)) {
            throw new AccessDeniedException("Impossible de modifier ton propre rôle — demande à un autre SUPER_ADMIN.");
        }
        target.setRole(role);
        userRepository.save(target);
        log.info("Rôle de {} changé en {} par {}", target.getUsername(), role, actingUsername);
        return UserResponse.from(target);
    }

    // ── Profil personnel (tout utilisateur authentifié) ─────────────
    public UserResponse me(String username) {
        return UserResponse.from(getByUsername(username));
    }

    @Transactional
    public void changeOwnPassword(String username, String currentPassword, String newPassword) {
        User user = getByUsername(username);
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new BadCredentialsException("Mot de passe actuel incorrect.");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("Le nouveau mot de passe doit faire au moins 6 caractères.");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        log.info("Mot de passe changé pour {}", username);
    }

    private User getOrThrow(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Utilisateur introuvable : " + id));
    }

    private User getByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new NoSuchElementException("Utilisateur introuvable : " + username));
    }
}
