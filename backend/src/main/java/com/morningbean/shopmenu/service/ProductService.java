package com.morningbean.shopmenu.service;

import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.Category;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Size;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Product CRUD for the authenticated shop (soft delete, full replace of sizes/add-ons). */
@Service
public class ProductService {
    private final ProductRepository products;
    private final CategoryRepository categories;
    private final DtoMapper mapper;

    public ProductService(ProductRepository products, CategoryRepository categories, DtoMapper mapper) {
        this.products = products;
        this.categories = categories;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<MenuDtos.ShopProduct> list(long shopId, Long categoryId, String q) {
        Map<Long, String> names = categoryNames(shopId);
        String needle = InputRules.trimToNull(q) == null ? null : q.trim().toLowerCase(Locale.ROOT);
        return products.findActiveByShop(shopId).stream()
                .filter(p -> categoryId == null || categoryId.equals(p.getCategoryId()))
                .filter(p -> needle == null || p.getName().toLowerCase(Locale.ROOT).contains(needle))
                .map(p -> mapper.shopProduct(p, names.get(p.getCategoryId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public MenuDtos.ShopProduct get(long shopId, long id) {
        Product p = find(shopId, id);
        return toDto(shopId, p);
    }

    @Transactional
    public MenuDtos.ShopProduct create(long shopId, MenuDtos.ProductRequest req) {
        Product p = new Product();
        p.setShopId(shopId);
        p.setSortOrder(products.maxSortOrder(shopId) + 1);
        apply(shopId, p, req);
        products.saveAndFlush(p);
        return toDto(shopId, p);
    }

    @Transactional
    public MenuDtos.ShopProduct update(long shopId, long id, MenuDtos.ProductRequest req) {
        Product p = find(shopId, id);
        validate(shopId, req);
        // Remove old rows first so the (product_id, size) / (product_id, name) unique keys don't clash
        // with the new rows (Hibernate flushes inserts before deletes).
        p.getSizes().clear();
        p.getAddons().clear();
        products.saveAndFlush(p);
        apply(shopId, p, req);
        products.saveAndFlush(p);
        return toDto(shopId, p);
    }

    @Transactional
    public void delete(long shopId, long id) {
        Product p = find(shopId, id);
        p.setDeletedAt(Instant.now());
        p.setVisible(false);
    }

    @Transactional
    public MenuDtos.ShopProduct patch(long shopId, long id, MenuDtos.ProductPatchRequest req) {
        Product p = find(shopId, id);
        if (req.visible() != null) p.setVisible(req.visible());
        if (req.outOfStock() != null) p.setOutOfStock(req.outOfStock());
        products.saveAndFlush(p);
        return toDto(shopId, p);
    }

    private void apply(long shopId, Product p, MenuDtos.ProductRequest req) {
        validate(shopId, req);
        p.setName(req.name().trim());
        p.setCategoryId(req.categoryId());
        p.setDescription(InputRules.trimToNull(req.description()));
        p.setImageUrl(InputRules.trimToNull(req.imageUrl()));
        p.setHasSugarLevel(req.hasSugarLevel() == null || req.hasSugarLevel());
        p.setVisible(req.visible() == null || req.visible());
        p.setOutOfStock(req.outOfStock() != null && req.outOfStock());

        boolean anyDefault = req.sizes().stream().anyMatch(s -> Boolean.TRUE.equals(s.isDefault()));
        for (int i = 0; i < req.sizes().size(); i++) {
            MenuDtos.ProductSizeDto s = req.sizes().get(i);
            boolean isDefault = anyDefault ? Boolean.TRUE.equals(s.isDefault()) : i == 0;
            p.addSize(new ProductSize(s.size(), scale(s.priceUsd()), s.priceKhr(), isDefault));
        }
        List<MenuDtos.AddonRequest> addons = req.addons() == null ? List.of() : req.addons();
        for (int i = 0; i < addons.size(); i++) {
            MenuDtos.AddonRequest a = addons.get(i);
            p.addAddon(new ProductAddon(a.name().trim(), scale(a.priceUsd()),
                    a.priceKhr() == null ? 0 : a.priceKhr(), i + 1));
        }
    }

    private void validate(long shopId, MenuDtos.ProductRequest req) {
        if (req.categoryId() != null && categories.findByIdAndShopId(req.categoryId(), shopId).isEmpty()) {
            throw ApiException.validation("categoryId", Msg.CATEGORY_NOT_FOUND);
        }
        Set<Size> seen = EnumSet.noneOf(Size.class);
        for (MenuDtos.ProductSizeDto s : req.sizes()) {
            if (!seen.add(s.size())) throw ApiException.validation("sizes", Msg.SIZES_DUPLICATE);
        }
        long defaults = req.sizes().stream().filter(s -> Boolean.TRUE.equals(s.isDefault())).count();
        if (defaults > 1) throw ApiException.validation("sizes", Msg.SIZES_DEFAULT);
        if (req.addons() != null) {
            Set<String> names = new HashSet<>();
            for (MenuDtos.AddonRequest a : req.addons()) {
                if (!names.add(a.name().trim())) throw ApiException.validation("addons", Msg.ADDONS_DUPLICATE);
            }
        }
    }

    private static BigDecimal scale(BigDecimal v) {
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }

    private Product find(long shopId, long id) {
        return products.findByIdAndShopIdAndDeletedAtIsNull(id, shopId)
                .orElseThrow(() -> ApiException.notFound(Msg.PRODUCT_NOT_FOUND));
    }

    private MenuDtos.ShopProduct toDto(long shopId, Product p) {
        String categoryName = p.getCategoryId() == null ? null
                : categories.findByIdAndShopId(p.getCategoryId(), shopId).map(Category::getName).orElse(null);
        return mapper.shopProduct(p, categoryName);
    }

    private Map<Long, String> categoryNames(long shopId) {
        return categories.findByShopIdOrderBySortOrderAscIdAsc(shopId).stream()
                .collect(Collectors.toMap(Category::getId, Category::getName));
    }
}
