package com.frauddetection.service;

import com.frauddetection.dto.AuthResponse;
import com.frauddetection.dto.LoginRequest;
import com.frauddetection.dto.RegisterResponse;
import com.frauddetection.entity.User;
import com.frauddetection.repository.UserRepository;
import com.frauddetection.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.NoSuchElementException;

@Service @RequiredArgsConstructor @Slf4j
public class AuthService {

    private final UserRepository      userRepository;
    private final PasswordEncoder     passwordEncoder;
    private final JwtUtils            jwtUtils;
    private final AuthenticationManager authenticationManager;

    /** Nom du compte partagé utilisé par le mode démo (réservé à l'inscription). */
    public static final String DEMO_USERNAME = "demo";

    @Value("${app.demo-mode:false}")
    private boolean demoMode;

    public AuthResponse login(LoginRequest request) {
        // Attraper toutes les exceptions d'auth ici, dans la couche service
        // car @RestControllerAdvice n'attrape pas les exceptions Spring Security
        // levées par authenticationManager (elles se passent dans le filter chain)
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getUsername(), request.getPassword()
                    )
            );
        } catch (DisabledException e) {
            log.warn("Tentative de connexion sur un compte inactif : {}", request.getUsername());
            throw new DisabledException(
                    "Ce compte n'a pas encore été validé par un administrateur.");
        } catch (AuthenticationException e) {
            log.warn("Échec de connexion pour '{}' : {}", request.getUsername(), e.getMessage());
            throw new BadCredentialsException("Identifiants incorrects");
        }

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new BadCredentialsException("Identifiants incorrects"));

        String token = jwtUtils.generateToken(user);
        log.info("Connexion réussie : {} ({})", user.getUsername(), user.getRole());

        return AuthResponse.builder()
                .token(token)
                .username(user.getUsername())
                .role(user.getRole().name())
                .expiresIn(jwtUtils.getExpirationMs())
                .build();
    }

    /**
     * Mode démo : délivre un JWT normal pour le compte partagé « demo »
     * (rôle ANALYST) sans mot de passe. Ne fonctionne que si DEMO_MODE=true ;
     * sinon 404, comme si la route n'existait pas. Toutes les règles RBAC
     * restent appliquées : ce compte n'accède ni à /api/users/** ni à
     * l'administration.
     */
    public AuthResponse demoLogin() {
        if (!demoMode) {
            throw new NoSuchElementException("Mode démo désactivé");
        }
        User user = userRepository.findByUsername(DEMO_USERNAME)
                .filter(User::isEnabled)
                .orElseThrow(() -> new NoSuchElementException("Compte démo indisponible"));
        return AuthResponse.builder()
                .token(jwtUtils.generateToken(user))
                .username(user.getUsername())
                .role(user.getRole().name())
                .expiresIn(jwtUtils.getExpirationMs())
                .build();
    }

    /**
     * Inscription publique : rôle et statut ne sont JAMAIS pris depuis la
     * requête client (c'était une faille avant — le formulaire pouvait
     * envoyer role=ADMIN et l'obtenir directement). Tout nouveau compte
     * démarre VIEWER + inactif ; seul un SUPER_ADMIN peut l'activer et lui
     * attribuer un rôle plus élevé (voir UserService).
     */
    public RegisterResponse register(String username, String rawPassword) {
        if (DEMO_USERNAME.equalsIgnoreCase(username) || userRepository.existsByUsername(username)) {
            throw new IllegalArgumentException("Nom d'utilisateur déjà pris : " + username);
        }
        User user = User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .role(User.Role.VIEWER)
                .isActive(false)
                .build();
        userRepository.save(user);
        log.info("Nouveau compte créé (en attente de validation) : {}", username);

        return RegisterResponse.builder()
                .username(username)
                .message("Compte créé avec succès. Un administrateur doit valider ton accès avant que tu puisses te connecter.")
                .build();
    }
}
