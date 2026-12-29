package com.morningbean.shop.repository;

import com.morningbean.domain.SubscriptionPayment;
import com.morningbean.domain.SubscriptionPaymentStatus;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubscriptionPaymentRepository
        extends JpaRepository<SubscriptionPayment, Long>, JpaSpecificationExecutor<SubscriptionPayment> {

    List<SubscriptionPayment> findByShopIdOrderByCreatedAtDescIdDesc(Long shopId);

    boolean existsByReferenceNoIgnoreCase(String referenceNo);

    boolean existsByShopIdAndStatus(Long shopId, SubscriptionPaymentStatus status);

    long countByStatus(SubscriptionPaymentStatus status);

    /** All-time total of payments with this status (null when there are none). */
    @Query("select sum(p.amountUsd) from SubscriptionPayment p where p.status = :status")
    BigDecimal sumAmountByStatus(@Param("status") SubscriptionPaymentStatus status);

    @Query("select sum(p.amountUsd) from SubscriptionPayment p where p.status = :status "
            + "and p.reviewedAt >= :from and p.reviewedAt < :to")
    BigDecimal sumAmountReviewedBetween(@Param("status") SubscriptionPaymentStatus status,
                                        @Param("from") Instant from,
                                        @Param("to") Instant to);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from SubscriptionPayment p where p.id = :id")
    Optional<SubscriptionPayment> lockById(@Param("id") Long id);
}
