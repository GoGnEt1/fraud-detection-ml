package com.frauddetection.repository;

import com.frauddetection.entity.Alert;
import com.frauddetection.entity.Transaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface AlertRepository extends JpaRepository<Alert, Long> {
    Page<Alert> findByResolvedFalse(Pageable pageable);
    Page<Alert> findBySeverity(Transaction.RiskLevel severity, Pageable pageable);
    Page<Alert> findBySeverityAndResolvedFalse(Transaction.RiskLevel severity, Pageable pageable);

    @Query("SELECT COUNT(a) FROM Alert a WHERE a.resolved = false")
    long countUnresolved();

    @Query("SELECT COUNT(a) FROM Alert a WHERE a.severity IN ('HIGH','CRITICAL') AND a.resolved = false")
    long countUnresolvedCritical();
}
