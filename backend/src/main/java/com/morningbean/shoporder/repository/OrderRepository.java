package com.morningbean.shoporder.repository;

import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {

    Optional<CustomerOrder> findByPublicToken(String publicToken);

    Optional<CustomerOrder> findByIdAndShopId(Long id, Long shopId);

    /** Row lock so two devices updating the same order can't both pass the status check. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from CustomerOrder o where o.id = :id and o.shopId = :shopId")
    Optional<CustomerOrder> lockByIdAndShopId(@Param("id") Long id, @Param("shopId") Long shopId);

    @Query("select o from CustomerOrder o where o.shopId = :shopId and o.createdAt >= :from and o.createdAt < :to "
            + "order by o.createdAt desc, o.id desc")
    List<CustomerOrder> findByShopAndPeriod(@Param("shopId") Long shopId,
                                            @Param("from") Instant from,
                                            @Param("to") Instant to);

    List<CustomerOrder> findTop50ByShopIdAndIdGreaterThanOrderByIdDesc(Long shopId, Long afterId);

    /** Active (NEW / PREPARING) orders of one day: the sidebar badge, matching the Orders page's default day. */
    long countByShopIdAndStatusInAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            Long shopId, Collection<OrderStatus> statuses, Instant from, Instant to);

    long countByShopId(Long shopId);

    /** One row: [count, sum(totalUsd), sum(totalKhr)]; sums are null when there are no rows. */
    @Query("select count(o), sum(o.totalUsd), sum(o.totalKhr) from CustomerOrder o where o.shopId = :shopId "
            + "and o.createdAt >= :from and o.createdAt < :to and o.status <> :excluded")
    List<Object[]> salesTotals(@Param("shopId") Long shopId,
                               @Param("from") Instant from,
                               @Param("to") Instant to,
                               @Param("excluded") OrderStatus excluded);

    /** Rows: [productId, productName, sum(quantity)] ordered by quantity desc. */
    @Query("select i.productId, i.productName, sum(i.quantity) from OrderItem i join i.order o "
            + "where o.shopId = :shopId and o.createdAt >= :from and o.createdAt < :to and o.status <> :excluded "
            + "group by i.productId, i.productName order by sum(i.quantity) desc, i.productName asc")
    List<Object[]> topProducts(@Param("shopId") Long shopId,
                               @Param("from") Instant from,
                               @Param("to") Instant to,
                               @Param("excluded") OrderStatus excluded,
                               Pageable pageable);

    /** Order history lookup by order number (unique per shop). */
    Optional<CustomerOrder> findByShopIdAndOrderNo(Long shopId, int orderNo);

    /** Order history lookup: the phone must have placed this order number at this shop. */
    boolean existsByShopIdAndOrderNoAndCustomerPhone(Long shopId, int orderNo, String customerPhone);

    /** A customer's latest orders at one shop (index idx_orders_shop_phone). */
    List<CustomerOrder> findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(Long shopId, String customerPhone);

    /** Earlier order of the same checkout (Idempotency-Key), if any. */
    Optional<CustomerOrder> findByShopIdAndIdempotencyKey(Long shopId, String idempotencyKey);
}
