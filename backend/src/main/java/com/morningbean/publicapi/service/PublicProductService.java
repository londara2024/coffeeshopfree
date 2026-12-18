package com.morningbean.publicapi.service;

import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.Category;
import com.morningbean.domain.Product;
import com.morningbean.domain.Shop;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shopmenu.dto.MenuDtos;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Public product listing (no login): search visible products by shop id, shop name, category or product name.
 * Only products of shops that are not CLOSED are returned.
 */
@Service
public class PublicProductService {
    public static final int DEFAULT_PAGE_SIZE = 20;
    public static final int MAX_PAGE_SIZE = 100;

    private final ProductRepository products;
    private final ShopRepository shops;
    private final CategoryRepository categories;
    private final DtoMapper mapper;

    public PublicProductService(ProductRepository products, ShopRepository shops,
                                CategoryRepository categories, DtoMapper mapper) {
        this.products = products;
        this.shops = shops;
        this.categories = categories;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public MenuDtos.PublicProductPage search(Long shopId, String shopName, Long categoryId, String q,
                                             Integer page, Integer size) {
        int pageNo = page == null ? 0 : Math.max(page, 0);
        int pageSize = size == null ? DEFAULT_PAGE_SIZE : Math.min(Math.max(size, 1), MAX_PAGE_SIZE);

        Page<Product> result = products.searchPublic(shopId, containsPattern(shopName), categoryId,
                containsPattern(q), PageRequest.of(pageNo, pageSize));

        List<Product> rows = result.getContent();
        Map<Long, Shop> shopById = shops.findAllById(
                        rows.stream().map(Product::getShopId).distinct().toList()).stream()
                .collect(Collectors.toMap(Shop::getId, Function.identity()));
        Map<Long, String> categoryName = categories.findAllById(
                        rows.stream().map(Product::getCategoryId).filter(Objects::nonNull).distinct().toList()).stream()
                .collect(Collectors.toMap(Category::getId, Category::getName));

        List<MenuDtos.PublicProductItem> items = rows.stream()
                .map(p -> toItem(p, shopById.get(p.getShopId()), categoryName.get(p.getCategoryId())))
                .toList();
        return new MenuDtos.PublicProductPage(items, pageNo, pageSize, result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public MenuDtos.PublicProductItem get(long id) {
        Product p = products.findById(id)
                .filter(x -> x.getDeletedAt() == null && x.isVisible())
                .orElseThrow(() -> ApiException.notFound(Msg.PRODUCT_NOT_FOUND));
        Shop shop = shops.findByIdAndDeletedAtIsNull(p.getShopId())
                .filter(Shop::isOpen)
                .orElseThrow(() -> ApiException.notFound(Msg.PRODUCT_NOT_FOUND));
        String category = p.getCategoryId() == null ? null
                : categories.findById(p.getCategoryId()).map(Category::getName).orElse(null);
        return toItem(p, shop, category);
    }

    private MenuDtos.PublicProductItem toItem(Product p, Shop shop, String categoryName) {
        MenuDtos.PublicProduct base = mapper.publicProduct(p);
        return new MenuDtos.PublicProductItem(
                base.id(), base.name(), base.description(), base.imageUrl(),
                base.hasSugarLevel(), base.outOfStock(),
                base.categoryId(), categoryName,
                shop.getId(), shop.getName(), shop.getSlug(),
                base.sizes(), base.addons());
    }

    /** "Bean" → "%bean%" (LIKE wildcards in the input are escaped); blank → "%" (no filter). */
    static String containsPattern(String raw) {
        String s = InputRules.trimToNull(raw);
        if (s == null) return "%";
        String escaped = s.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
