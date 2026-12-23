package com.morningbean.shoporder.service;

import com.morningbean.shoporder.dto.OrderDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderStatus;
import com.morningbean.domain.Product;
import com.morningbean.shoporder.repository.OrderRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shop.dto.ShopDtos;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Owner order list, polling, status updates and dashboard aggregates. */
@Service
public class ShopOrderService {
    static final Set<OrderStatus> ACTIVE = EnumSet.of(OrderStatus.NEW, OrderStatus.PREPARING);

    private final OrderRepository orders;
    private final ProductRepository products;
    private final DtoMapper mapper;

    public ShopOrderService(OrderRepository orders, ProductRepository products, DtoMapper mapper) {
        this.orders = orders;
        this.products = products;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public OrderDtos.ShopOrderList list(long shopId, LocalDate date, String status, String q) {
        LocalDate day = date == null ? AppTime.today() : date;
        String filter = status == null || status.isBlank() ? "ALL" : status.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ALL", "ACTIVE", "COMPLETED").contains(filter)) {
            throw ApiException.validation("status", Msg.INVALID_VALUE);
        }
        String needle = InputRules.trimToNull(q);
        List<CustomerOrder> dayOrders = orders.findByShopAndPeriod(shopId, AppTime.startOfDay(day), AppTime.startOfNextDay(day))
                .stream()
                .filter(o -> matches(o, needle))
                .toList();
        long active = dayOrders.stream().filter(o -> ACTIVE.contains(o.getStatus())).count();
        long completed = dayOrders.stream().filter(o -> o.getStatus() == OrderStatus.COMPLETED).count();
        List<OrderDtos.ShopOrder> result = dayOrders.stream()
                .filter(o -> switch (filter) {
                    case "ACTIVE" -> ACTIVE.contains(o.getStatus());
                    case "COMPLETED" -> o.getStatus() == OrderStatus.COMPLETED;
                    default -> true;
                })
                .map(mapper::shopOrder)
                .toList();
        return new OrderDtos.ShopOrderList(new OrderDtos.Counts(dayOrders.size(), active, completed), result);
    }

    static boolean matches(CustomerOrder o, String q) {
        if (q == null) return true;
        String n = q.toLowerCase(Locale.ROOT);
        String digits = n.startsWith("#") ? n.substring(1) : n;
        return String.valueOf(o.getOrderNo()).contains(digits)
                || (o.getCustomerName() != null && o.getCustomerName().toLowerCase(Locale.ROOT).contains(n))
                || o.getCustomerPhone().contains(n.replaceAll("[\\s\\-]", ""));
    }

    @Transactional(readOnly = true)
    public List<OrderDtos.ShopOrder> newSince(long shopId, Long afterId) {
        return orders.findTop50ByShopIdAndIdGreaterThanOrderByIdDesc(shopId, afterId == null ? 0L : afterId)
                .stream().map(mapper::shopOrder).toList();
    }

    @Transactional
    public OrderDtos.ShopOrder patch(long shopId, long id, OrderDtos.OrderPatchRequest req) {
        CustomerOrder o = orders.lockByIdAndShopId(id, shopId)
                .orElseThrow(() -> ApiException.notFound(Msg.ORDER_NOT_FOUND));
        if (req.status() != null && req.status() != o.getStatus()) {
            if (!canMove(o.getStatus(), req.status())) throw ApiException.conflict("status", Msg.ORDER_STATUS_LOCKED);
            o.setStatus(req.status());
            if (req.status() == OrderStatus.COMPLETED) o.setCompletedAt(Instant.now());
        }
        if (req.paid() != null && req.paid() != o.isPaid()) {
            if (o.getStatus() == OrderStatus.CANCELLED) throw ApiException.conflict("paid", Msg.ORDER_CANCELLED_PAID);
            o.setPaid(req.paid());
        }
        orders.saveAndFlush(o);
        return mapper.shopOrder(o);
    }

    /**
     * Order life cycle: NEW → PREPARING → COMPLETED, and NEW/PREPARING → CANCELLED.
     * COMPLETED and CANCELLED are final, so sales reports can't change after the fact.
     */
    static boolean canMove(OrderStatus from, OrderStatus to) {
        return switch (from) {
            case NEW -> to == OrderStatus.PREPARING || to == OrderStatus.COMPLETED || to == OrderStatus.CANCELLED;
            case PREPARING -> to == OrderStatus.COMPLETED || to == OrderStatus.CANCELLED;
            default -> false;
        };
    }

    @Transactional(readOnly = true)
    public ShopDtos.Dashboard dashboard(long shopId) {
        LocalDate today = AppTime.today();
        YearMonth month = YearMonth.from(today);
        Instant monthStart = AppTime.startOfMonth(month);
        Instant monthEnd = AppTime.startOfNextMonth(month);

        ShopDtos.Totals todayTotals = totals(shopId, AppTime.startOfDay(today), AppTime.startOfNextDay(today));
        ShopDtos.Totals monthTotals = totals(shopId, monthStart, monthEnd);

        List<Object[]> rows = orders.topProducts(shopId, monthStart, monthEnd, OrderStatus.CANCELLED, PageRequest.of(0, 5));
        List<Long> ids = rows.stream().map(r -> (Long) r[0]).filter(Objects::nonNull).toList();
        Map<Long, Product> byId = ids.isEmpty() ? Map.of() : products.findByIdIn(ids).stream()
                .filter(p -> p.getShopId().equals(shopId))
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        List<ShopDtos.TopProduct> top = rows.stream().map(r -> {
            Long pid = (Long) r[0];
            Product p = pid == null ? null : byId.get(pid);
            return new ShopDtos.TopProduct(pid, (String) r[1], p == null ? null : p.getImageUrl(),
                    ((Number) r[2]).longValue());
        }).toList();

        // Only today's: the Orders page shows today by default, so an old order nobody finished
        // must not keep a number on the badge with nothing to see behind it.
        long active = orders.countByShopIdAndStatusInAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                shopId, ACTIVE, AppTime.startOfDay(today), AppTime.startOfNextDay(today));
        return new ShopDtos.Dashboard(todayTotals, monthTotals, top, active);
    }

    private ShopDtos.Totals totals(long shopId, Instant from, Instant to) {
        List<Object[]> rows = orders.salesTotals(shopId, from, to, OrderStatus.CANCELLED);
        if (rows.isEmpty()) return new ShopDtos.Totals(0, DtoMapper.money(BigDecimal.ZERO), 0);
        Object[] r = rows.get(0);
        long count = r[0] == null ? 0 : ((Number) r[0]).longValue();
        BigDecimal usd = r[1] == null ? BigDecimal.ZERO : new BigDecimal(r[1].toString());
        long khr = r[2] == null ? 0 : ((Number) r[2]).longValue();
        return new ShopDtos.Totals(count, DtoMapper.money(usd), khr);
    }
}
