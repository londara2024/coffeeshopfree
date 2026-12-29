package com.morningbean.common;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.config.AppProperties;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderItem;
import com.morningbean.domain.OrderItemAddon;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Shop;
import com.morningbean.domain.SubscriptionPayment;
import com.morningbean.shop.dto.ShopDtos;
import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.shoporder.dto.OrderDtos;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Component;

/** Entity to API DTO conversion. */
@Component
public class DtoMapper {
    private final AppProperties props;

    public DtoMapper(AppProperties props) {
        this.props = props;
    }

    public static BigDecimal money(BigDecimal v) {
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }

    public String menuUrl(Shop shop) {
        return props.clientBase() + "/" + shop.getSlug();
    }

    public ShopDtos.ShopProfile shopProfile(Shop s) {
        return new ShopDtos.ShopProfile(s.getId(), s.getName(), s.getSlug(), s.getPhone(), s.getLogoUrl(),
                s.getPaymentQrType(), s.customerPaymentQrUrl(), s.getPaymentQrUrl(), s.getPaymentQrAbaUrl(),
                s.getTelegramUsername(), s.isTelegramLinked(),
                s.isSoundEnabled(), s.getPlanStatus(), s.getClosedReason(),
                AppTime.toOffset(s.getTrialEndsAt()), AppTime.toOffset(s.getExpiresAt()), menuUrl(s));
    }

    public AdminDtos.AdminShop adminShop(Shop s) {
        return new AdminDtos.AdminShop(s.getId(), s.getName(), s.getSlug(), menuUrl(s), s.getPhone(),
                s.getPlanStatus(), s.getClosedReason(), AppTime.toOffset(s.getExpiresAt()),
                AppTime.toOffset(s.getCreatedAt()));
    }

    public AdminDtos.AdminShopDetail adminShopDetail(Shop s, long orderCount, long productCount) {
        return new AdminDtos.AdminShopDetail(s.getId(), s.getName(), s.getSlug(), menuUrl(s), s.getPhone(),
                s.getPlanStatus(), s.getClosedReason(), AppTime.toOffset(s.getExpiresAt()),
                AppTime.toOffset(s.getCreatedAt()), orderCount, productCount);
    }

    public MenuDtos.ProductSizeDto size(ProductSize s) {
        return new MenuDtos.ProductSizeDto(s.getSize(), money(s.getPriceUsd()), s.getPriceKhr(), s.isDefaultSize());
    }

    public MenuDtos.ProductAddonDto addon(ProductAddon a) {
        return new MenuDtos.ProductAddonDto(a.getId(), a.getName(), money(a.getPriceUsd()), a.getPriceKhr());
    }

    private List<MenuDtos.ProductSizeDto> sizes(Product p) {
        return p.getSizes().stream()
                .sorted((a, b) -> Integer.compare(a.getSize().ordinal(), b.getSize().ordinal()))
                .map(this::size).toList();
    }

    public MenuDtos.PublicProduct publicProduct(Product p) {
        return new MenuDtos.PublicProduct(p.getId(), p.getCategoryId(), p.getName(), p.getDescription(),
                p.getImageUrl(), p.isHasSugarLevel(), p.isOutOfStock(), sizes(p),
                p.getAddons().stream().map(this::addon).toList());
    }

    public MenuDtos.ShopProduct shopProduct(Product p, String categoryName) {
        return new MenuDtos.ShopProduct(p.getId(), p.getCategoryId(), p.getName(), p.getDescription(),
                p.getImageUrl(), p.isHasSugarLevel(), p.isOutOfStock(), sizes(p),
                p.getAddons().stream().map(this::addon).toList(),
                p.isVisible(), categoryName, p.getSortOrder());
    }

    public OrderDtos.OrderItemDto orderItem(OrderItem i) {
        return new OrderDtos.OrderItemDto(i.getProductId(), i.getProductName(), i.getSize(), i.getSugarLevel(),
                i.getQuantity(), i.getNote(), i.getAddons().stream().map(OrderItemAddon::getAddonName).toList(),
                money(i.getUnitPriceUsd()), i.getUnitPriceKhr(), money(i.getLineTotalUsd()), i.getLineTotalKhr());
    }

    public OrderDtos.ShopOrder shopOrder(CustomerOrder o) {
        return new OrderDtos.ShopOrder(o.getId(), o.getOrderNo(), o.getCustomerName(), o.getCustomerPhone(),
                o.getOrderType(), o.getPaymentMethod(), o.isPaid(), o.getStatus(), money(o.getTotalUsd()),
                o.getTotalKhr(), AppTime.toOffset(o.getCreatedAt()), AppTime.toOffset(o.getCompletedAt()),
                o.getItems().stream().map(this::orderItem).toList());
    }

    public static String telegramUrl(Shop s) {
        String u = s.getTelegramUsername();
        if (u == null || u.isBlank()) return null;
        return "https://t.me/" + (u.startsWith("@") ? u.substring(1) : u);
    }

    public OrderDtos.PublicOrder publicOrder(CustomerOrder o, Shop s) {
        return new OrderDtos.PublicOrder(o.getOrderNo(), o.getPublicToken(), o.getStatus(), money(o.getTotalUsd()),
                o.getTotalKhr(), o.getOrderType(), o.getPaymentMethod(), AppTime.toOffset(o.getCreatedAt()),
                telegramUrl(s),
                new OrderDtos.PublicOrderShop(s.getName(), s.getSlug(), s.customerPaymentQrType(), s.customerPaymentQrUrl()),
                o.getItems().stream().map(this::orderItem).toList());
    }

    public ShopDtos.SubscriptionPaymentDto subscriptionPayment(SubscriptionPayment p) {
        return new ShopDtos.SubscriptionPaymentDto(p.getId(), AppTime.toOffset(p.getCreatedAt()),
                money(p.getAmountUsd()), p.getMethod(), p.getReferenceNo(), p.getStatus(), p.getPeriodStart(),
                p.getPeriodEnd(), p.getRejectReason());
    }

    public AdminDtos.AdminPayment adminPayment(SubscriptionPayment p, String shopName) {
        return new AdminDtos.AdminPayment(p.getId(), AppTime.toOffset(p.getCreatedAt()), p.getShopId(), shopName,
                money(p.getAmountUsd()), p.getMethod(), p.getReferenceNo(), p.getStatus(),
                AppTime.toOffset(p.getReviewedAt()), p.getRejectReason());
    }
}
