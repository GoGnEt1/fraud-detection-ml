package com.frauddetection.config;

import com.frauddetection.entity.User;
import com.frauddetection.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        if (!userRepository.existsByUsername("superadmin")) {
            userRepository.save(User.builder()
                    .username("superadmin")
                    .password(passwordEncoder.encode("superadmin123"))
                    .role(User.Role.SUPER_ADMIN)
                    .isActive(true)
                    .build());
            log.info("✓ Compte superadmin créé — À CHANGER en production !");
        }
        if (!userRepository.existsByUsername("admin")) {
            userRepository.save(User.builder()
                    .username("admin")
                    .password(passwordEncoder.encode("admin123"))
                    .role(User.Role.ADMIN)
                    .isActive(true)
                    .build());
            log.info("✓ Compte admin créé");
        }
        if (!userRepository.existsByUsername("analyst")) {
            userRepository.save(User.builder()
                    .username("analyst")
                    .password(passwordEncoder.encode("analyst123"))
                    .role(User.Role.ANALYST)
                    .isActive(true)
                    .build());
            log.info("✓ Compte analyst créé");
        }
    }
}
