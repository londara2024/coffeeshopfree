package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.AdminActivityLog;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Shop;
import com.morningbean.domain.SubscriptionPayment;
import com.morningbean.domain.SubscriptionPaymentStatus;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admin panel: shops, payments, close/reopen, approve/reject, with an audit log. */
@Service
public class AdminService {
    private static final int MAX_PAGE_SIZE = 100;

    private final ShopRepository shops;
    private final SubscriptionPaymentRepository payments;
    private final OrderRepository orders;
    private final ProductRepository products;
    private final AdminActivityLogRepository logs;
    private final DtoMapper mapper;

    public AdminService(ShopRepository shops, SubscriptionPaymentRepository payments, OrderRepository orders,
                        ProductRepository products, AdminActivityLogRepository logs, DtoMapper mapper) {
        this.shops = shops;
        this.payments = payments;
        this.orders = orders;
        this.products = products;
        this.logs = logs;
        this.mapper = mapper;
    }

    // ---------------------------------------------------------------- shops

    @Transactional(readOnly = true)
    public AdminDtos.AdminShopPage shops(String status, String q, int page, int size) {
        PlanStatus planStatus = parseEnum(PlanStatus.class, status, "status");
        String needle = InputRules.trimToNull(q);
        Specification<Shop> spec = (root, query, cb) -> cb.isNull(root.get("deletedAt"));
        if (planStatus != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("planStatus"), planStatus));
        }
        if (needle != null) {
            String like = "%" + escapeLike(needle.toLowerCase(Locale.ROOT)) + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("name")), like, '\\'),
                    cb.like(cb.lower(root.get("slug")), like, '\\'),
                    cb.like(root.get("phone"), like, '\\')));
        }
        Page<Shop> result = shops.findAll(spec, pageRequest(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        AdminDtos.ShopSummary summary = new AdminDtos.ShopSummary(
                shops.countByDeletedAtIsNull(),
                shops.countByPlanStatusAndDeletedAtIsNull(PlanStatus.FREE),
                shops.countByPlanStatusAndDeletedAtIsNull(PlanStatus.PAID),
                shops.countByPlanStatusAndDeletedAtIsNull(PlanStatus.CLOSED));
        return new AdminDtos.AdminShopPage(summary, result.getContent().stream().map(mapper::adminShop).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public AdminDtos.AdminShopDetail shop(long id) {
        Shop s = findShop(id);
        return mapper.adminShopDetail(s, orders.countByShopId(id), products.countByShopIdAndDeletedAtIsNull(id));
    }

    @Transactional
    public AdminDtos.AdminShop close(long adminId, long id) {
        Shop s = shops.lockById(id).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("previousStatus", s.getPlanStatus().name());
        detail.put("previousClosedReason", s.getClosedReason() == null ? null : s.getClosedReason().name());
        s.setPlanStatus(PlanStatus.CLOSED);
        s.setClosedReason(com.morningbean.domain.ClosedReason.ADMIN);
        log(adminId, "shop.close", "shop", id, detail);
        return mapper.adminShop(s);
    }

    @Transactional
    public AdminDtos.AdminShop reopen(long adminId, long id) {
        Shop s = shops.lockById(id).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        Instant now = Instant.now();
        PlanStatus previous = s.getPlanStatus();
        PlanStatus next;
        if (s.getExpiresAt().isAfter(now) && payments.existsByShopIdAndStatus(id, SubscriptionPaymentStatus.VERIFIED)) {
            next = PlanStatus.PAID;
        } else if (s.getTrialEndsAt().isAfter(now) && s.getExpiresAt().isAfter(now)) {
            next = PlanStatus.FREE;
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CANNOT_REOPEN", Msg.CANNOT_REOPEN);
        }
        s.setPlanStatus(next);
        s.setClosedReason(null);
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("previousStatus", previous.name());
        detail.put("newStatus", next.name());
        log(adminId, "shop.reopen", "shop", id, detail);
        return mapper.adminShop(s);
    }

    /**
     * Admin sets the expiry day by hand. The time of day is kept, so the table shows the chosen day.
     * A shop closed because it expired opens again when the new day is in the future; a shop closed
     * by the admin stays closed; an open shop whose new expiry has passed is closed as EXPIRED now.
     */
    @Transactional
    public AdminDtos.AdminShop updateExpiry(long adminId, long id, LocalDate expiresOn) {
        Shop s = shops.lockById(id).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        LocalDate today = AppTime.today();
        if (expiresOn.isBefore(today.minusYears(10)) || expiresOn.isAfter(today.plusYears(10))) {
            throw ApiException.validation("expiresOn", Msg.EXPIRY_OUT_OF_RANGE);
        }
        Instant previous = s.getExpiresAt();
        PlanStatus previousStatus = s.getPlanStatus();
        Instant next = previous.atZone(AppTime.ZONE).with(expiresOn).toInstant();
        s.setExpiresAt(next);

        Instant now = Instant.now();
        if (next.isAfter(now)) {
            if (s.getPlanStatus() == PlanStatus.CLOSED && s.getClosedReason() == com.morningbean.domain.ClosedReason.EXPIRED) {
                boolean paid = payments.existsByShopIdAndStatus(id, SubscriptionPaymentStatus.VERIFIED);
                s.setPlanStatus(paid || !s.getTrialEndsAt().isAfter(now) ? PlanStatus.PAID : PlanStatus.FREE);
                s.setClosedReason(null);
            }
        } else if (s.getPlanStatus() != PlanStatus.CLOSED) {
            s.setPlanStatus(PlanStatus.CLOSED);
            s.setClosedReason(com.morningbean.domain.ClosedReason.EXPIRED);
        }

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("previousExpiresAt", AppTime.toOffset(previous).toString());
        detail.put("newExpiresAt", AppTime.toOffset(next).toString());
        detail.put("previousStatus", previousStatus.name());
        detail.put("newStatus", s.getPlanStatus().name());
        log(adminId, "shop.expiry", "shop", id, detail);
        return mapper.adminShop(s);
    }

    // ---------------------------------------------------------------- payments

    @Transactional(readOnly = true)
    public AdminDtos.AdminPaymentPage payments(String status, int page, int size) {
        SubscriptionPaymentStatus st = parseEnum(SubscriptionPaymentStatus.class, status, "status");
        Specification<SubscriptionPayment> spec = (root, query, cb) -> cb.conjunction();
        if (st != null) spec = (root, query, cb) -> cb.equal(root.get("status"), st);
        Page<SubscriptionPayment> result = payments.findAll(spec,
                pageRequest(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        List<Long> shopIds = result.getContent().stream().map(SubscriptionPayment::getShopId).distinct().toList();
        Map<Long, String> names = shopIds.isEmpty() ? Map.of() : shops.findAllById(shopIds).stream()
                .collect(Collectors.toMap(Shop::getId, Shop::getName));

        YearMonth month = AppTime.currentMonth();
        BigDecimal revenue = payments.sumAmountReviewedBetween(SubscriptionPaymentStatus.VERIFIED,
                AppTime.startOfMonth(month), AppTime.startOfNextMonth(month));
        AdminDtos.PaymentSummary summary = new AdminDtos.PaymentSummary(DtoMapper.money(revenue),
                payments.countByStatus(SubscriptionPaymentStatus.PENDING),
                DtoMapper.money(payments.sumAmountByStatus(SubscriptionPaymentStatus.VERIFIED)),
                payments.countByStatus(SubscriptionPaymentStatus.VERIFIED));
        return new AdminDtos.AdminPaymentPage(summary,
                result.getContent().stream().map(p -> mapper.adminPayment(p, names.get(p.getShopId()))).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional
    public AdminDtos.AdminPayment approve(long adminId, long id) {
        SubscriptionPayment p = payments.lockById(id).orElseThrow(() -> ApiException.notFound(Msg.PAYMENT_NOT_FOUND));
        if (p.getStatus() != SubscriptionPaymentStatus.PENDING) throw ApiException.conflict(Msg.PAYMENT_ALREADY_REVIEWED);
        Shop shop = shops.lockById(p.getShopId()).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));

        Instant now = Instant.now();
        Period period = extend(shop.getExpiresAt(), now, p.getMonths());
        Instant previousExpiry = shop.getExpiresAt();
        shop.setExpiresAt(period.newExpiresAt());
        shop.setPlanStatus(PlanStatus.PAID);
        shop.setClosedReason(null);

        p.setStatus(SubscriptionPaymentStatus.VERIFIED);
        p.setPeriodStart(period.start());
        p.setPeriodEnd(period.end());
        p.setReviewedBy(adminId);
        p.setReviewedAt(now);
        p.setRejectReason(null);

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("shopId", shop.getId());
        detail.put("months", p.getMonths());
        detail.put("previousExpiresAt", AppTime.toOffset(previousExpiry).toString());
        detail.put("newExpiresAt", AppTime.toOffset(period.newExpiresAt()).toString());
        log(adminId, "payment.approve", "subscription_payment", id, detail);
        return mapper.adminPayment(p, shop.getName());
    }

    /** Paid period for an approval: starts at max(now, expiresAt) and runs {@code months} calendar months. */
    public record Period(java.time.LocalDate start, java.time.LocalDate end, Instant newExpiresAt) {}

    public static Period extend(Instant expiresAt, Instant now, int months) {
        Instant base = expiresAt.isAfter(now) ? expiresAt : now;
        ZonedDateTime baseZ = base.atZone(AppTime.ZONE);
        ZonedDateTime endZ = baseZ.plusMonths(Math.max(1, months));
        return new Period(baseZ.toLocalDate(), endZ.toLocalDate().minusDays(1), endZ.toInstant());
    }

    @Transactional
    public AdminDtos.AdminPayment reject(long adminId, long id, String reason) {
        SubscriptionPayment p = payments.lockById(id).orElseThrow(() -> ApiException.notFound(Msg.PAYMENT_NOT_FOUND));
        if (p.getStatus() != SubscriptionPaymentStatus.PENDING) throw ApiException.conflict(Msg.PAYMENT_ALREADY_REVIEWED);
        p.setStatus(SubscriptionPaymentStatus.REJECTED);
        p.setRejectReason(InputRules.trimToNull(reason));
        p.setReviewedBy(adminId);
        p.setReviewedAt(Instant.now());
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("shopId", p.getShopId());
        detail.put("reason", p.getRejectReason());
        log(adminId, "payment.reject", "subscription_payment", id, detail);
        String shopName = shops.findById(p.getShopId()).map(Shop::getName).orElse(null);
        return mapper.adminPayment(p, shopName);
    }

    // ---------------------------------------------------------------- helpers

    private Shop findShop(long id) {
        return shops.findByIdAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
    }

    private void log(long adminId, String action, String targetType, long targetId, Map<String, Object> detail) {
        logs.save(new AdminActivityLog(adminId, action, targetType, targetId, detail));
    }

    private static PageRequest pageRequest(int page, int size, Sort sort) {
        int p = Math.max(0, page);
        int s = size <= 0 ? 20 : Math.min(size, MAX_PAGE_SIZE);
        return PageRequest.of(p, s, sort);
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String value, String field) {
        if (value == null || value.isBlank() || value.equalsIgnoreCase("ALL")) return null;
        try {
            return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.validation(field, Msg.INVALID_VALUE);
        }
    }
}
