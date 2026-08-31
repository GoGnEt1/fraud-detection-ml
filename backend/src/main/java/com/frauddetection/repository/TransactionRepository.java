package com.frauddetection.repository;

import com.frauddetection.entity.Transaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    Page<Transaction> findByStatus(Transaction.TransactionStatus status, Pageable pageable);
    Page<Transaction> findByRiskLevel(Transaction.RiskLevel riskLevel, Pageable pageable);
    Page<Transaction> findByIsFraudTrue(Pageable pageable);

    @Query("SELECT COUNT(t) FROM Transaction t WHERE t.isFraud = true")
    long countFraudulent();

    @Query("SELECT COUNT(t) FROM Transaction t WHERE t.riskLevel IN ('HIGH','CRITICAL')")
    long countHighRisk();

    @Query("SELECT AVG(t.fraudProbability) FROM Transaction t WHERE t.analyzedAt IS NOT NULL")
    Double avgFraudProbability();
}
