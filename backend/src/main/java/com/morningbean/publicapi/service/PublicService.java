package com.morningbean.publicapi.service;

import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderItem;
import com.morningbean.domain.OrderItemAddon;
import com.morningbean.domain.OrderStatus;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.Shop;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.shoporder.dto.OrderDtos;
import com.morningbean.telegram.event.OrderCreatedEvent;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Customer-facing menu and orders (no auth). */
@Service
public class PublicService {
    static final java.util.regex.Pattern IDEMPOTENCY_KEY = java.util.regex.Pattern.compile("^[A-Za-z0-9_-]{8,64}$");

    private final ShopRepository shops;
    private final CategoryRepository categories;
    private final ProductRepository products;
    private final OrderRepository orders;
    private final DtoMapper mapper;
    private final ApplicationEventPublisher events;

    public PublicService(ShopRepository shops, CategoryRepository categories, ProductRepository products,
                         OrderRepository orders, DtoMapper mapper, ApplicationEventPublisher events) {
        this.shops = shops;
        this.categories = categories;
        this.products = products;
        this.orders = orders;
        this.mapper = mapper;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public MenuDtos.PublicShop shop(String slug) {
        Shop shop = shops.findBySlugAndDeletedAtIsNull(InputRules.normalizeSlug(slug))
                .orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        boolean open = shop.isOpen();
        List<MenuDtos.CategoryDto> cats = open
                ? categories.findByShopIdOrderBySortOrderAscIdAsc(shop.getId()).stream()
                        .map(c -> new MenuDtos.CategoryDto(c.getId(), c.getName())).toList()
                : List.of();
        List<MenuDtos.PublicProduct> prods = open
                ? products.findVisibleByShop(shop.getId()).stream().map(mapper::publicProduct).toList()
                : List.of();
        return new MenuDtos.PublicShop(shop.getId(), shop.getName(), shop.getSlug(), shop.getPhone(),
                shop.getLogoUrl(), open, shop.customerPaymentQrType(), shop.customerPaymentQrUrl(), cats, prods);
    }

    /**
     * Public order where the shop is chosen by shopId and/or shopName (no slug, no login).
     * Finds the shop, then runs the normal order flow (row lock, open check, server-side prices, Telegram).
     */
    @Transactional
    public OrderDtos.PublicOrder placeOrder(OrderDtos.PlaceOrderRequest req) {
        return placeOrder(req, null);
    }

    @Transactional
    public OrderDtos.PublicOrder placeOrder(OrderDtos.PlaceOrderRequest req, String idempotencyKey) {
        Shop shop = resolveShop(req.shopId(), req.shopName());
        return createOrder(shop.getSlug(), req.toCreateOrderRequest(), idempotencyKey);
    }

    Shop resolveShop(Long shopId, String rawName) {
        String name = InputRules.trimToNull(rawName);
        if (shopId == null && name == null) {
            throw ApiException.validation(Map.of("shopId", Msg.SHOP_REQUIRED, "shopName", Msg.SHOP_REQUIRED));
        }
        if (shopId != null) {
            Shop shop = shops.findByIdAndDeletedAtIsNull(shopId)
                    .orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
            if (name != null && !shop.getName().trim().equalsIgnoreCase(name)) {
                throw ApiException.validation("shopName", Msg.SHOP_NAME_MISMATCH);
            }
            return shop;
        }
        List<Shop> found = shops.findActiveByNameIgnoreCase(name);
        if (found.isEmpty()) throw ApiException.notFound(Msg.SHOP_NOT_FOUND);
        if (found.size() > 1) throw ApiException.conflict("shopName", Msg.SHOP_NAME_AMBIGUOUS);
        return found.get(0);
    }

    @Transactional
    public OrderDtos.PublicOrder createOrder(String slug, OrderDtos.CreateOrderRequest req) {
        return createOrder(slug, req, null);
    }

    /**
     * @param idempotencyKey optional client-chosen key; a repeat with the same key returns the order
     *                       created the first time (no duplicate order, no second Telegram message).
     */
    @Transactional
    public OrderDtos.PublicOrder createOrder(String slug, OrderDtos.CreateOrderRequest req, String idempotencyKey) {
        String key = InputRules.trimToNull(idempotencyKey);
        if (key != null && !IDEMPOTENCY_KEY.matcher(key).matches()) {
            throw ApiException.validation("Idempotency-Key", Msg.INVALID_VALUE);
        }
        // Row lock serialises order numbers per shop (SELECT ... FOR UPDATE), and also makes the
        // "already have this key?" check below safe against two identical requests at once.
        Shop shop = shops.lockBySlug(InputRules.normalizeSlug(slug))
                .orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        if (key != null) {
            var existing = orders.findByShopIdAndIdempotencyKey(shop.getId(), key);
            if (existing.isPresent()) return mapper.publicOrder(existing.get(), shop);
        }
        if (!shop.isOpen()) throw ApiException.shopClosed();

        String phone = InputRules.normalizePhone(req.customerPhone());
        if (!InputRules.isValidPhone(phone)) throw ApiException.validation("customerPhone", Msg.PHONE_INVALID);

        List<Long> ids = req.items().stream().map(OrderDtos.CreateOrderItem::productId).distinct().toList();
        Map<Long, Product> byId = products.findByIdIn(ids).stream()
                .filter(p -> p.getShopId().equals(shop.getId()))
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        CustomerOrder order = new CustomerOrder();
        order.setShopId(shop.getId());
        order.setCustomerName(InputRules.trimToNull(req.customerName()));
        order.setCustomerPhone(phone);
        order.setOrderType(req.orderType());
        order.setPaymentMethod(req.paymentMethod());
        order.setStatus(OrderStatus.NEW);
        order.setPaid(false);

        BigDecimal totalUsd = BigDecimal.ZERO;
        long totalKhr = 0;
        for (int i = 0; i < req.items().size(); i++) {
            OrderDtos.CreateOrderItem it = req.items().get(i);
            Product p = byId.get(it.productId());
            OrderPricing.PricedLine line = OrderPricing.price(p, it.size(), it.sugarLevel(), it.quantity(),
                    it.addonIds(), "items[" + i + "]");
            OrderItem item = new OrderItem();
            item.setProductId(p.getId());
            item.setProductName(p.getName());
            item.setSize(line.size().getSize());
            item.setSugarLevel(line.sugarLevel());
            item.setQuantity(line.quantity());
            item.setNote(InputRules.trimToNull(it.note()));
            item.setUnitPriceUsd(line.unitPriceUsd());
            item.setUnitPriceKhr(line.unitPriceKhr());
            item.setLineTotalUsd(line.lineTotalUsd());
            item.setLineTotalKhr(line.lineTotalKhr());
            for (ProductAddon a : line.addons()) {
                item.addAddon(new OrderItemAddon(a.getId(), a.getName(), a.getPriceUsd(), a.getPriceKhr()));
            }
            order.addItem(item);
            totalUsd = totalUsd.add(line.lineTotalUsd());
            totalKhr += line.lineTotalKhr();
        }
        if (totalKhr > OrderPricing.MAX_ORDER_KHR || totalUsd.compareTo(OrderPricing.MAX_ORDER_USD) > 0) {
            throw ApiException.validation("items", Msg.ORDER_TOO_LARGE);
        }
        order.setTotalUsd(totalUsd);
        order.setTotalKhr(Math.toIntExact(totalKhr));

        order.setOrderNo(shop.getNextOrderNo());
        shop.setNextOrderNo(shop.getNextOrderNo() + 1);
        order.setPublicToken(InputRules.randomHex(16));
        order.setIdempotencyKey(key);
        orders.save(order);

        events.publishEvent(new OrderCreatedEvent(order.getId()));
        return mapper.publicOrder(order, shop);
    }

    /**
     * A customer's orders at one shop, found by phone or by order number:
     * <ul>
     *   <li>phone only → that phone's latest 50 orders, newest first (empty list when none);</li>
     *   <li>order number only → that one order (404 when there is none);</li>
     *   <li>both → the phone's latest 50 orders, if that phone placed that order (404 otherwise,
     *       with one message whichever field is wrong).</li>
     * </ul>
     */
    @Transactional(readOnly = true)
    public List<OrderDtos.PublicOrder> orderHistory(String slug, OrderDtos.OrderLookupRequest req) {
        Shop shop = shops.findBySlugAndDeletedAtIsNull(InputRules.normalizeSlug(slug))
                .orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        String phone = InputRules.trimToNull(InputRules.normalizePhone(req.phone()));
        Integer orderNo = req.orderNo();
        if (phone == null && orderNo == null) throw ApiException.validation("phone", Msg.ORDER_LOOKUP_REQUIRED);
        if (phone != null && !InputRules.isValidPhone(phone)) throw ApiException.validation("phone", Msg.PHONE_INVALID);

        if (phone == null) {
            CustomerOrder order = orders.findByShopIdAndOrderNo(shop.getId(), orderNo)
                    .orElseThrow(() -> ApiException.notFound(Msg.ORDER_NOT_FOUND));
            return List.of(mapper.publicOrder(order, shop));
        }
        if (orderNo != null && !orders.existsByShopIdAndOrderNoAndCustomerPhone(shop.getId(), orderNo, phone)) {
            throw ApiException.notFound(Msg.ORDER_LOOKUP_NO_MATCH);
        }
        return orders.findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(shop.getId(), phone).stream()
                .map(o -> mapper.publicOrder(o, shop))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDtos.PublicOrder order(String token) {
        if (token == null || !token.matches("[0-9a-fA-F]{32}")) throw ApiException.notFound(Msg.ORDER_NOT_FOUND);
        CustomerOrder order = orders.findByPublicToken(token.toLowerCase())
                .orElseThrow(() -> ApiException.notFound(Msg.ORDER_NOT_FOUND));
        Shop shop = shops.findById(order.getShopId()).orElseThrow(() -> ApiException.notFound(Msg.ORDER_NOT_FOUND));
        return mapper.publicOrder(order, shop);
    }
}
