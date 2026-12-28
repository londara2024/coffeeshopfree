package com.morningbean.shop.service;

import com.morningbean.shop.dto.ShopDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.Msg;
import com.morningbean.config.AppProperties;
import com.morningbean.domain.Shop;
import com.morningbean.domain.SubscriptionPayment;
import com.morningbean.domain.SubscriptionPaymentStatus;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Shop-side subscription info and payment submission. */
@Service
public class SubscriptionService {
    private final ShopRepository shops;
    private final SubscriptionPaymentRepository payments;
    private final SettingsService settings;
    private final DtoMapper mapper;
    private final AppProperties props;

    public SubscriptionService(ShopRepository shops, SubscriptionPaymentRepository payments,
                               SettingsService settings, DtoMapper mapper, AppProperties props) {
        this.shops = shops;
        this.payments = payments;
        this.settings = settings;
        this.mapper = mapper;
        this.props = props;
    }

    @Transactional(readOnly = true)
    public ShopDtos.Subscription get(long shopId) {
        Shop shop = shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(ApiException::unauthorized);
        int trialDays = settings.trialDays();
        Instant now = Instant.now();
        long daysLeft = daysLeft(shop.getExpiresAt(), now);
        long daysUsed = trialDaysUsed(shop.getTrialEndsAt(), trialDays, now);
        return new ShopDtos.Subscription(shop.getPlanStatus(), shop.getClosedReason(),
                AppTime.toOffset(shop.getTrialEndsAt()), AppTime.toOffset(shop.getExpiresAt()),
                trialDays, daysUsed, daysLeft, DtoMapper.money(settings.monthlyFeeUsd()),
                props.platform().effectiveKhqr(),
                settings.get(SettingsService.PLATFORM_QR_IMAGE_URL), settings.get(SettingsService.PLATFORM_PAY_LINK),
                payments.findByShopIdOrderByCreatedAtDescIdDesc(shopId).stream().map(mapper::subscriptionPayment).toList());
    }

    /** Whole days until {@code expiresAt}, rounded up; 0 once expired. */
    public static long daysLeft(Instant expiresAt, Instant now) {
        long seconds = Duration.between(now, expiresAt).getSeconds();
        if (seconds <= 0) return 0;
        return (seconds + 86_399) / 86_400;
    }

    /** Days of the trial already used (trial start = trialEndsAt - trialDays), clamped to [0, trialDays]. */
    public static long trialDaysUsed(Instant trialEndsAt, int trialDays, Instant now) {
        Instant start = trialEndsAt.minus(trialDays, ChronoUnit.DAYS);
        long used = Math.floorDiv(Duration.between(start, now).getSeconds(), 86_400);
        return Math.max(0, Math.min(trialDays, used));
    }

    @Transactional
    public ShopDtos.SubscriptionPaymentDto createPayment(long shopId, ShopDtos.CreatePaymentRequest req) {
        shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(ApiException::unauthorized);
        String ref = req.referenceNo().trim();
        if (payments.existsByReferenceNoIgnoreCase(ref)) throw ApiException.conflict("referenceNo", Msg.REFERENCE_TAKEN);
        SubscriptionPayment p = new SubscriptionPayment();
        p.setShopId(shopId);
        p.setAmountUsd(DtoMapper.money(settings.monthlyFeeUsd()));
        p.setMonths(1);
        p.setMethod(req.method());
        p.setReferenceNo(ref);
        p.setStatus(SubscriptionPaymentStatus.PENDING);
        try {
            payments.saveAndFlush(p);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("referenceNo", Msg.REFERENCE_TAKEN);
        }
        return mapper.subscriptionPayment(p);
    }
}
