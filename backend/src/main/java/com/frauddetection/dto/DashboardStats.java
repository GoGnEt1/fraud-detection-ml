package com.frauddetection.dto;

import com.frauddetection.entity.Alert;
import com.frauddetection.entity.Transaction;
import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data @Builder
public class DashboardStats {
    private long   totalTransactions;
    private long   fraudulentTransactions;
    private long   highRiskTransactions;
    private long   unresolvedAlerts;
    private long   criticalAlerts;
    private Double fraudRate;
    private Double avgFraudProbability;

    @Data @Builder
    public static class AlertResponse {
        private Long id;
        private Long transactionId;
        private Transaction.RiskLevel severity;
        private String message;
        private boolean resolved;
        private LocalDateTime createdAt;

        public static AlertResponse from(Alert a) {
            return AlertResponse.builder()
                    .id(a.getId())
                    .transactionId(a.getTransaction().getId())
                    .severity(a.getSeverity())
                    .message(a.getMessage())
                    .resolved(a.isResolved())
                    .createdAt(a.getCreatedAt())
                    .build();
        }
    }
}
