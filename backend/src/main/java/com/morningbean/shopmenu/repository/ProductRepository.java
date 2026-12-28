package com.morningbean.shopmenu.repository;

import com.morningbean.domain.Product;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("select p from Product p where p.shopId = :shopId and p.deletedAt is null order by p.sortOrder asc, p.id asc")
    List<Product> findActiveByShop(@Param("shopId") Long shopId);

    @Query("select p from Product p where p.shopId = :shopId and p.deletedAt is null and p.visible = true "
            + "order by p.sortOrder asc, p.id asc")
    List<Product> findVisibleByShop(@Param("shopId") Long shopId);

    Optional<Product> findByIdAndShopIdAndDeletedAtIsNull(Long id, Long shopId);

    String PUBLIC_SEARCH_WHERE = """
             where s.id = p.shopId
               and p.deletedAt is null and p.visible = true
               and s.deletedAt is null and s.planStatus <> com.morningbean.domain.PlanStatus.CLOSED
               and (:shopId is null or p.shopId = :shopId)
               and lower(s.name) like :shopNamePattern escape '\\'
               and (:categoryId is null or p.categoryId = :categoryId)
               and lower(p.name) like :namePattern escape '\\'
            """;

    /**
     * Public product search: visible, not-deleted products of shops that are not closed.
     * Patterns are lower-case LIKE patterns ({@code "%"} = no filter).
     */
    @Query(value = "select p from Product p, Shop s" + PUBLIC_SEARCH_WHERE
            + " order by s.name asc, p.sortOrder asc, p.id asc",
            countQuery = "select count(p) from Product p, Shop s" + PUBLIC_SEARCH_WHERE)
    Page<Product> searchPublic(@Param("shopId") Long shopId,
                               @Param("shopNamePattern") String shopNamePattern,
                               @Param("categoryId") Long categoryId,
                               @Param("namePattern") String namePattern,
                               Pageable pageable);

    List<Product> findByIdIn(Collection<Long> ids);

    long countByShopIdAndDeletedAtIsNull(Long shopId);

    /** Image URLs of every product of the shop (also deleted ones), for removing the files. */
    @Query("select p.imageUrl from Product p where p.shopId = :shopId and p.imageUrl is not null")
    List<String> findImageUrlsByShop(@Param("shopId") Long shopId);

    @Query("select p.categoryId, count(p) from Product p where p.shopId = :shopId and p.deletedAt is null "
            + "and p.categoryId is not null group by p.categoryId")
    List<Object[]> countByCategory(@Param("shopId") Long shopId);

    @Query("select coalesce(max(p.sortOrder), 0) from Product p where p.shopId = :shopId")
    Integer maxSortOrder(@Param("shopId") Long shopId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Product p set p.categoryId = null where p.shopId = :shopId and p.categoryId = :categoryId")
    int clearCategory(@Param("shopId") Long shopId, @Param("categoryId") Long categoryId);
}
