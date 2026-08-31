package com.frauddetection.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.frauddetection.client.MlServiceClient;
import com.frauddetection.dto.TransactionRequest;
import com.frauddetection.dto.TransactionResponse;
import com.frauddetection.entity.Alert;
import com.frauddetection.entity.Transaction;
import com.frauddetection.repository.AlertRepository;
import com.frauddetection.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service @RequiredArgsConstructor @Slf4j
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final AlertRepository alertRepository;
    private final MlServiceClient mlServiceClient;
    private final ObjectMapper objectMapper;

    @Transactional
    public TransactionResponse analyze(TransactionRequest request) {
        Transaction transaction = Transaction.builder()
                .amount(request.getAmount()).timeSeconds(request.getTime())
                .pcaFeaturesJson(toJson(request.getFeatures()))
                .status(Transaction.TransactionStatus.PENDING).build();
        transaction = transactionRepository.save(transaction);

        Map<String, Object> payload = new HashMap<>(request.getFeatures());
        payload.put("Amount", request.getAmount().doubleValue());
        payload.put("Time",   request.getTime());

        try {
            Map<String, Object> result = mlServiceClient.predict(payload);

            double fraudProb    = toDouble(result.get("fraud_probability"));
            double anomalyScore = toDouble(result.get("anomaly_score"));
            boolean isFraud     = Boolean.TRUE.equals(result.get("is_fraud"));
            boolean isAnomaly   = Boolean.TRUE.equals(result.get("is_anomaly"));
            Transaction.RiskLevel risk = Transaction.RiskLevel.valueOf(
                    (String) result.getOrDefault("risk_level", "LOW"));

            transaction.setFraudProbability(fraudProb);
            transaction.setAnomalyScore(anomalyScore);
            transaction.setIsFraud(isFraud);
            transaction.setIsAnomaly(isAnomaly);
            transaction.setRiskLevel(risk);
            transaction.setAnalyzedAt(LocalDateTime.now());
            transaction.setStatus(isFraud
                    ? Transaction.TransactionStatus.FLAGGED
                    : Transaction.TransactionStatus.ANALYZED);
            transaction = transactionRepository.save(transaction);

            if (risk == Transaction.RiskLevel.HIGH || risk == Transaction.RiskLevel.CRITICAL) {
                Alert alert = Alert.builder()
                        .transaction(transaction).severity(risk)
                        .message(String.format("Transaction #%d — %s (P=%.1f%%)",
                                transaction.getId(), risk, fraudProb * 100))
                        .details("Anomaly score : " + anomalyScore).build();
                alertRepository.save(alert);
                log.info("Alerte {} créée pour transaction {}", risk, transaction.getId());
            }

            log.info("Transaction {} — risque : {} (P(fraude)={})",
                    transaction.getId(), risk, String.format("%.3f", fraudProb));

        } catch (Exception e) {
            log.error("Erreur ML pour transaction {} : {}", transaction.getId(), e.getMessage());
            transaction.setStatus(Transaction.TransactionStatus.PENDING);
            transactionRepository.save(transaction);
            throw new RuntimeException("Le service ML est indisponible. Réessayez.", e);
        }
        return TransactionResponse.from(transaction);
    }

    public Page<TransactionResponse> findAll(Pageable pageable) {
        return transactionRepository.findAll(pageable).map(TransactionResponse::from);
    }

    public Page<TransactionResponse> findByStatus(Transaction.TransactionStatus s, Pageable p) {
        return transactionRepository.findByStatus(s, p).map(TransactionResponse::from);
    }

    public Page<TransactionResponse> findFraudulent(Pageable pageable) {
        return transactionRepository.findByIsFraudTrue(pageable).map(TransactionResponse::from);
    }

    public TransactionResponse findById(Long id) {
        return transactionRepository.findById(id)
                .map(TransactionResponse::from)
                .orElseThrow(() -> new NoSuchElementException("Transaction introuvable : " + id));
    }

    public Map<String, Object> explain(Long id) {
        Transaction tx = transactionRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Transaction introuvable : " + id));
        Map<String, Object> payload = new HashMap<>(fromJson(tx.getPcaFeaturesJson()));
        payload.put("Amount", tx.getAmount().doubleValue());
        payload.put("Time",   tx.getTimeSeconds());
        return mlServiceClient.explain(payload);
    }

    private String toJson(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (JsonProcessingException e) { throw new RuntimeException(e); }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fromJson(String json) {
        try { return objectMapper.readValue(json, Map.class); }
        catch (JsonProcessingException e) { throw new RuntimeException(e); }
    }

    private double toDouble(Object v) {
        return v instanceof Number n ? n.doubleValue() : 0.0;
    }
}
