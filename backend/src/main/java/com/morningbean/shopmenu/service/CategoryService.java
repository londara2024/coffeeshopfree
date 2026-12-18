package com.morningbean.shopmenu.service;

import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.domain.Category;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Category CRUD and ordering, scoped to one shop. */
@Service
public class CategoryService {
    private final CategoryRepository categories;
    private final ProductRepository products;

    public CategoryService(CategoryRepository categories, ProductRepository products) {
        this.categories = categories;
        this.products = products;
    }

    @Transactional(readOnly = true)
    public List<MenuDtos.ShopCategory> list(long shopId) {
        Map<Long, Long> counts = productCounts(shopId);
        return categories.findByShopIdOrderBySortOrderAscIdAsc(shopId).stream()
                .map(c -> new MenuDtos.ShopCategory(c.getId(), c.getName(), c.getSortOrder(),
                        counts.getOrDefault(c.getId(), 0L)))
                .toList();
    }

    @Transactional
    public MenuDtos.ShopCategory create(long shopId, MenuDtos.CategoryRequest req) {
        String name = req.name().trim();
        if (categories.existsByShopIdAndName(shopId, name)) throw ApiException.conflict("name", Msg.CATEGORY_EXISTS);
        Category c = new Category();
        c.setShopId(shopId);
        c.setName(name);
        c.setSortOrder(categories.maxSortOrder(shopId) + 1);
        categories.saveAndFlush(c);
        return new MenuDtos.ShopCategory(c.getId(), c.getName(), c.getSortOrder(), 0);
    }

    @Transactional
    public MenuDtos.ShopCategory rename(long shopId, long id, MenuDtos.CategoryRequest req) {
        Category c = find(shopId, id);
        String name = req.name().trim();
        if (categories.existsByShopIdAndNameAndIdNot(shopId, name, id)) {
            throw ApiException.conflict("name", Msg.CATEGORY_EXISTS);
        }
        c.setName(name);
        categories.saveAndFlush(c);
        return new MenuDtos.ShopCategory(c.getId(), c.getName(), c.getSortOrder(),
                productCounts(shopId).getOrDefault(c.getId(), 0L));
    }

    @Transactional
    public void delete(long shopId, long id) {
        Category c = find(shopId, id);
        products.clearCategory(shopId, c.getId());
        categories.deleteById(c.getId());
    }

    @Transactional
    public void reorder(long shopId, List<Long> ids) {
        Map<Long, Category> own = categories.findByShopIdOrderBySortOrderAscIdAsc(shopId).stream()
                .collect(Collectors.toMap(Category::getId, Function.identity()));
        if (ids.stream().anyMatch(id -> id == null || !own.containsKey(id)) || new HashSet<>(ids).size() != ids.size()) {
            throw ApiException.validation("ids", Msg.INVALID_VALUE);
        }
        int order = 1;
        for (Long id : ids) own.get(id).setSortOrder(order++);
        // categories not mentioned keep their relative order after the listed ones
        for (Category c : own.values().stream()
                .filter(c -> !ids.contains(c.getId()))
                .sorted((a, b) -> a.getSortOrder() != b.getSortOrder()
                        ? Integer.compare(a.getSortOrder(), b.getSortOrder()) : Long.compare(a.getId(), b.getId()))
                .toList()) {
            c.setSortOrder(order++);
        }
    }

    private Category find(long shopId, long id) {
        return categories.findByIdAndShopId(id, shopId).orElseThrow(() -> ApiException.notFound(Msg.CATEGORY_NOT_FOUND));
    }

    private Map<Long, Long> productCounts(long shopId) {
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : products.countByCategory(shopId)) {
            counts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return counts;
    }
}
