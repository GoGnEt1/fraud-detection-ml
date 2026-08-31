package com.frauddetection.service;

import com.frauddetection.dto.DashboardStats;
import com.frauddetection.repository.AlertRepository;
import com.frauddetection.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service @RequiredArgsConstructor
public class DashboardService {

    private final TransactionRepository transactionRepository;
    private final AlertRepository alertRepository;

    public DashboardStats getStats() {
        long total      = transactionRepository.count();
        long fraudulent = transactionRepository.countFraudulent();
        long highRisk   = transactionRepository.countHighRisk();
        long unresolved = alertRepository.countUnresolved();
        long critical   = alertRepository.countUnresolvedCritical();
        Double avgProb  = transactionRepository.avgFraudProbability();

        return DashboardStats.builder()
                .totalTransactions(total).fraudulentTransactions(fraudulent)
                .highRiskTransactions(highRisk).unresolvedAlerts(unresolved)
                .criticalAlerts(critical)
                .fraudRate(total > 0 ? (double) fraudulent / total * 100 : 0.0)
                .avgFraudProbability(avgProb != null ? avgProb : 0.0)
                .build();
    }
}
