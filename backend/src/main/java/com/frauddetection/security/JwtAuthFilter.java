package com.frauddetection.security;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;
    // Inject the concrete impl — NOT UserDetailsService interface from SecurityConfig
    private final UserDetailsServiceImpl userDetailsService;

    /**
     * Login / inscription sont publics : un vieux token expiré encore présent dans
     * le navigateur ne doit surtout pas les bloquer (sinon, 401 sur la tentative
     * de reconnexion elle-même).
     */
    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        return request.getRequestURI().startsWith("/api/auth/");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        final String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        final String jwt = authHeader.substring(7);

        try {
            final String username = jwtUtils.extractUsername(jwt);

            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = userDetailsService.loadUserByUsername(username);

                // isEnabled() n'est vérifié par Spring Security que lors du login
                // (DaoAuthenticationProvider). Sans ce check ici, un compte
                // désactivé APRÈS coup garderait un JWT valide et fonctionnel
                // jusqu'à son expiration — on revérifie donc à chaque requête.
                if (!userDetails.isEnabled()) {
                    log.warn("JWT valide mais compte désactivé : {}", username);
                    filterChain.doFilter(request, response);
                    return;
                }

                if (jwtUtils.isTokenValid(jwt, userDetails)) {
                    UsernamePasswordAuthenticationToken authToken =
                            new UsernamePasswordAuthenticationToken(
                                    userDetails, null, userDetails.getAuthorities()
                            );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (JwtException | UsernameNotFoundException e) {
            // Token expiré (session de 2 h écoulée), falsifié, ou compte supprimé.
            // Sans ce 401 explicite, la requête continuerait en anonyme et Spring
            // répondrait 403 — que le frontend ne peut pas distinguer d'un vrai
            // « accès interdit » (VIEWER sur une route ANALYST, par ex.).
            // Ce filtre passe APRÈS CorsFilter : les en-têtes CORS sont déjà posés,
            // le navigateur peut donc lire ce 401 au lieu d'une erreur CORS opaque.
            log.info("JWT refusé pour {} : {}", request.getRequestURI(), e.getMessage());
            sendSessionExpired(response);
            return;
        } catch (Exception e) {
            log.warn("Échec auth JWT pour {} : {}", request.getRequestURI(), e.getMessage());
        }

        filterChain.doFilter(request, response);
    }

    private void sendSessionExpired(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(
                "{\"status\":401,\"error\":\"Unauthorized\","
              + "\"message\":\"Session expirée, veuillez vous reconnecter.\"}");
    }
}
