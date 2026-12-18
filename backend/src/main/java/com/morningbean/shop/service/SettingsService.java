package com.morningbean.shop.service;

import com.morningbean.shop.repository.AppSettingRepository;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads platform settings from {@code app_settings}, with safe defaults. */
@Service
public class SettingsService {
    public static final int DEFAULT_TRIAL_DAYS = 90;
    public static final BigDecimal DEFAULT_MONTHLY_FEE = new BigDecimal("1.00");

    private final AppSettingRepository repo;

    public SettingsService(AppSettingRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public int trialDays() {
        return repo.findById("trial_days").map(s -> {
            try {
                return Integer.parseInt(s.getSettingValue().trim());
            } catch (NumberFormatException e) {
                return DEFAULT_TRIAL_DAYS;
            }
        }).orElse(DEFAULT_TRIAL_DAYS);
    }

    @Transactional(readOnly = true)
    public BigDecimal monthlyFeeUsd() {
        return repo.findById("monthly_fee_usd").map(s -> {
            try {
                return new BigDecimal(s.getSettingValue().trim());
            } catch (NumberFormatException e) {
                return DEFAULT_MONTHLY_FEE;
            }
        }).orElse(DEFAULT_MONTHLY_FEE);
    }
}
