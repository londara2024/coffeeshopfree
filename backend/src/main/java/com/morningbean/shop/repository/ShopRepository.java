package com.morningbean.shop.repository;

import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Shop;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShopRepository extends JpaRepository<Shop, Long>, JpaSpecificationExecutor<Shop> {

    Optional<Shop> findBySlugAndDeletedAtIsNull(String slug);

    Optional<Shop> findByIdAndDeletedAtIsNull(Long id);

    /** Current token version of a live (not deleted) shop; empty = the shop can't be logged in. */
    @org.springframework.data.jpa.repository.Query("select s.tokenVersion from Shop s where s.id = :id and s.deletedAt is null")
    Optional<Integer> findTokenVersion(@org.springframework.data.repository.query.Param("id") Long id);

    Optional<Shop> findByPhoneAndDeletedAtIsNull(String phone);

    Optional<Shop> findByTelegramLinkToken(String telegramLinkToken);

    /** Shop names are not unique, so this can return more than one shop. */
    @Query("select s from Shop s where lower(s.name) = lower(:name) and s.deletedAt is null order by s.id")
    java.util.List<Shop> findActiveByNameIgnoreCase(@Param("name") String name);

    boolean existsBySlug(String slug);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    long countByDeletedAtIsNull();

    long countByPlanStatusAndDeletedAtIsNull(PlanStatus planStatus);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Shop s where s.slug = :slug and s.deletedAt is null")
    Optional<Shop> lockBySlug(@Param("slug") String slug);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Shop s where s.id = :id and s.deletedAt is null")
    Optional<Shop> lockById(@Param("id") Long id);

    @Modifying
    @Query("update Shop s set s.planStatus = :closed, s.closedReason = :reason, s.updatedAt = :now "
            + "where s.planStatus in :statuses and s.expiresAt < :now and s.deletedAt is null")
    int expireShops(@Param("closed") PlanStatus closed,
                    @Param("reason") ClosedReason reason,
                    @Param("statuses") Collection<PlanStatus> statuses,
                    @Param("now") Instant now);
}
