package com.morningbean.shopmenu.repository;

import com.morningbean.domain.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findByShopIdOrderBySortOrderAscIdAsc(Long shopId);

    Optional<Category> findByIdAndShopId(Long id, Long shopId);

    boolean existsByShopIdAndName(Long shopId, String name);

    boolean existsByShopIdAndNameAndIdNot(Long shopId, String name, Long id);

    @Query("select coalesce(max(c.sortOrder), 0) from Category c where c.shopId = :shopId")
    Integer maxSortOrder(@Param("shopId") Long shopId);
}
