package com.frauddetection.dto;

import com.frauddetection.entity.Transaction;
import lombok.Builder;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data @Builder
public class TransactionResponse {
    private Long id;
    private BigDecimal amount;
    private Double fraudProbability;
    private Double anomalyScore;
    private Transaction.RiskLevel riskLevel;
    private Boolean isFraud;
    private Boolean isAnomaly;
    private Transaction.TransactionStatus status;
    private LocalDateTime createdAt;
    private LocalDateTime analyzedAt;

    public static TransactionResponse from(Transaction t) {
        return TransactionResponse.builder()
                .id(t.getId()).amount(t.getAmount())
                .fraudProbability(t.getFraudProbability())
                .anomalyScore(t.getAnomalyScore())
                .riskLevel(t.getRiskLevel()).isFraud(t.getIsFraud())
                .isAnomaly(t.getIsAnomaly()).status(t.getStatus())
                .createdAt(t.getCreatedAt()).analyzedAt(t.getAnalyzedAt())
                .build();
    }
}
