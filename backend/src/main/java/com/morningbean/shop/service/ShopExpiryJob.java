package com.morningbean.shop.service;

import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.PlanStatus;
import com.morningbean.shop.repository.ShopRepository;
import java.time.Instant;
import java.util.EnumSet;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Hourly: FREE/PAID shops whose {@code expiresAt} has passed become CLOSED / EXPIRED. */
@Component
public class ShopExpiryJob {
    private static final Logger log = LoggerFactory.getLogger(ShopExpiryJob.class);

    private final ShopRepository shops;

    public ShopExpiryJob(ShopRepository shops) {
        this.shops = shops;
    }

    @Scheduled(fixedRateString = "PT1H", initialDelayString = "PT1M")
    @Transactional
    public void expireShops() {
        int n = shops.expireShops(PlanStatus.CLOSED, ClosedReason.EXPIRED,
                EnumSet.of(PlanStatus.FREE, PlanStatus.PAID), Instant.now());
        if (n > 0) log.info("Closed {} expired shop(s)", n);
    }
}
