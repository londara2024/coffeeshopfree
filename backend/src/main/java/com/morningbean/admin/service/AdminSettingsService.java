package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.config.AppProperties;
import com.morningbean.domain.AdminActivityLog;
import com.morningbean.shop.service.SettingsService;
import com.morningbean.shop.service.UploadService;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Platform settings the admin edits: the QR code (image or link) and payment link shops pay the subscription with. */
@Service
public class AdminSettingsService {
    /** admin_activity_logs.target_id is required; platform settings have no row id. */
    private static final long SETTINGS_TARGET_ID = 0L;

    private final SettingsService settings;
    private final UploadService uploads;
    private final AppProperties props;
    private final AdminActivityLogRepository logs;

    public AdminSettingsService(SettingsService settings, UploadService uploads, AppProperties props,
                                AdminActivityLogRepository logs) {
        this.settings = settings;
        this.uploads = uploads;
        this.props = props;
        this.logs = logs;
    }

    @Transactional(readOnly = true)
    public AdminDtos.PaymentQrSettings paymentQr() {
        return new AdminDtos.PaymentQrSettings(
                settings.get(SettingsService.PLATFORM_QR_IMAGE_URL),
                settings.get(SettingsService.PLATFORM_PAY_LINK),
                props.platform().effectiveKhqr());
    }

    /** Saves both values; an empty value removes it. */
    @Transactional
    public AdminDtos.PaymentQrSettings updatePaymentQr(long adminId, AdminDtos.UpdatePaymentQrRequest req) {
        String image = checkedUrl("qrImageUrl", req.qrImageUrl());
        String link = checkedUrl("payLink", req.payLink());
        settings.set(SettingsService.PLATFORM_QR_IMAGE_URL, image);
        settings.set(SettingsService.PLATFORM_PAY_LINK, link);
        Map<String, Object> detail = new HashMap<>();
        detail.put("qrImageUrl", image);
        detail.put("payLink", link);
        logs.save(new AdminActivityLog(adminId, "settings.payment_qr", "settings", SETTINGS_TARGET_ID, detail));
        return paymentQr();
    }

    /** Stores the uploaded JPG/PNG and makes it the QR image (the payment link is kept). */
    @Transactional
    public AdminDtos.PaymentQrSettings uploadPaymentQr(long adminId, MultipartFile file) {
        String url = uploads.storeImage(file);
        settings.set(SettingsService.PLATFORM_QR_IMAGE_URL, url);
        Map<String, Object> detail = new HashMap<>();
        detail.put("qrImageUrl", url);
        logs.save(new AdminActivityLog(adminId, "settings.payment_qr_upload", "settings", SETTINGS_TARGET_ID, detail));
        return paymentQr();
    }

    /**
     * Null for empty (the field is optional); otherwise an absolute http(s) URL of at most 255
     * characters (blocks javascript: and the like). "pay.ababank.com/x" becomes "https://pay.ababank.com/x".
     */
    static String checkedUrl(String field, String raw) {
        if (raw == null || raw.isBlank()) return null;
        String url = raw.trim();
        if (!url.contains("://") && !url.contains(":")) url = "https://" + url;
        if (url.length() > SettingsService.MAX_VALUE) throw ApiException.validation(field, Msg.URL_TOO_LONG);
        try {
            URI uri = new URI(url);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!(scheme.equals("https") || scheme.equals("http")) || uri.getHost() == null || uri.getHost().isBlank()) {
                throw ApiException.validation(field, Msg.URL_INVALID);
            }
        } catch (URISyntaxException e) {
            throw ApiException.validation(field, Msg.URL_INVALID);
        }
        return url;
    }
}
