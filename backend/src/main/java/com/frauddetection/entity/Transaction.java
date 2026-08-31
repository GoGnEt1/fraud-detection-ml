package com.frauddetection.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "transactions", indexes = {
    @Index(name = "idx_tx_status",     columnList = "status"),
    @Index(name = "idx_tx_risk_level", columnList = "risk_level"),
    @Index(name = "idx_tx_created_at", columnList = "created_at")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "pca_features", columnDefinition = "TEXT", nullable = false)
    private String pcaFeaturesJson;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(name = "time_seconds")
    private Double timeSeconds;

    // Double (float8 en PostgreSQL) — pas de precision/scale sur les types flottants
    @Column(name = "fraud_probability")
    private Double fraudProbability;

    @Column(name = "anomaly_score")
    private Double anomalyScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "risk_level", length = 10)
    private RiskLevel riskLevel;

    @Column(name = "is_fraud")
    private Boolean isFraud;

    @Column(name = "is_anomaly")
    private Boolean isAnomaly;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionStatus status;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "analyzed_at")
    private LocalDateTime analyzedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = TransactionStatus.PENDING;
    }

    public enum RiskLevel       { LOW, MEDIUM, HIGH, CRITICAL }
    public enum TransactionStatus { PENDING, ANALYZED, FLAGGED, CLEARED, BLOCKED }
}
