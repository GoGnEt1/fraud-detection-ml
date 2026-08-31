package com.frauddetection.service;

import com.frauddetection.dto.DashboardStats;
import com.frauddetection.entity.Alert;
import com.frauddetection.entity.Transaction;
import com.frauddetection.entity.User;
import com.frauddetection.repository.AlertRepository;
import com.frauddetection.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.NoSuchElementException;

@Service @RequiredArgsConstructor @Slf4j
public class AlertService {

    private final AlertRepository alertRepository;
    private final UserRepository userRepository;

    /**
     * Point d'entrée unique pour la liste des alertes : combine le filtre
     * "non résolues" et un filtre optionnel de sévérité (HIGH, CRITICAL, ...).
     */
    public Page<DashboardStats.AlertResponse> find(boolean unresolvedOnly, Transaction.RiskLevel severity, Pageable pageable) {
        Page<Alert> page;
        if (severity != null && unresolvedOnly) {
            page = alertRepository.findBySeverityAndResolvedFalse(severity, pageable);
        } else if (severity != null) {
            page = alertRepository.findBySeverity(severity, pageable);
        } else if (unresolvedOnly) {
            page = alertRepository.findByResolvedFalse(pageable);
        } else {
            page = alertRepository.findAll(pageable);
        }
        return page.map(DashboardStats.AlertResponse::from);
    }

    public Page<DashboardStats.AlertResponse> findUnresolved(Pageable pageable) {
        return alertRepository.findByResolvedFalse(pageable).map(DashboardStats.AlertResponse::from);
    }

    public Page<DashboardStats.AlertResponse> findAll(Pageable pageable) {
        return alertRepository.findAll(pageable).map(DashboardStats.AlertResponse::from);
    }

    @Transactional
    public DashboardStats.AlertResponse resolve(Long alertId) {
        Alert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new NoSuchElementException("Alerte introuvable : " + alertId));
        if (alert.isResolved()) throw new IllegalStateException("Alerte déjà résolue.");

        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User resolver = userRepository.findByUsername(username)
                .orElseThrow(() -> new NoSuchElementException("Utilisateur introuvable"));

        alert.setResolved(true);
        alert.setResolvedBy(resolver);
        alert.setResolvedAt(LocalDateTime.now());
        alertRepository.save(alert);
        log.info("Alerte {} résolue par {}", alertId, username);
        return DashboardStats.AlertResponse.from(alert);
    }
}
