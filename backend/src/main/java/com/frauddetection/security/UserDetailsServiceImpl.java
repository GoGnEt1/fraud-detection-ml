package com.frauddetection.security;

import com.frauddetection.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/**
 * Implémentation de UserDetailsService extraite de SecurityConfig
 * pour éviter la dépendance circulaire :
 *   JwtAuthFilter → UserDetailsService → SecurityConfig → JwtAuthFilter
 *
 * En isolant UserDetailsService dans sa propre classe @Service,
 * Spring peut l'instancier indépendamment des deux autres.
 */
@Service
@RequiredArgsConstructor
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException(
                        "Utilisateur introuvable : " + username));
    }
}
