package com.morningbean.shop.service;

import com.morningbean.domain.AppSetting;
import com.morningbean.shop.repository.AppSettingRepository;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads platform settings from {@code app_settings}, with safe defaults. */
@Service
public class SettingsService {
    public static final int DEFAULT_TRIAL_DAYS = 90;
    public static final BigDecimal DEFAULT_MONTHLY_FEE = new BigDecimal("1.00");
    /** QR image (uploaded or a link) that shops scan to pay the subscription; set by the admin. */
    public static final String PLATFORM_QR_IMAGE_URL = "platform_qr_image_url";
    /** Optional payment link (e.g. a bank pay link) shown next to that QR; set by the admin. */
    public static final String PLATFORM_PAY_LINK = "platform_pay_link";
    /** app_settings.setting_value is VARCHAR(255). */
    public static final int MAX_VALUE = 255;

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

    /** The value, or null when it is not set (or blank). */
    @Transactional(readOnly = true)
    public String get(String key) {
        return repo.findById(key).map(AppSetting::getSettingValue)
                .filter(v -> !v.isBlank()).orElse(null);
    }

    /** Saves the value; null or blank removes the setting. */
    @Transactional
    public void set(String key, String value) {
        if (value == null || value.isBlank()) {
            repo.deleteById(key);
            return;
        }
        AppSetting s = repo.findById(key).orElseGet(() -> {
            AppSetting n = new AppSetting();
            n.setSettingKey(key);
            return n;
        });
        s.setSettingValue(value.trim());
        repo.save(s);
    }
}
