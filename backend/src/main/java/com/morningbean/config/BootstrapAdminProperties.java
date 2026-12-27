package com.morningbean.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The first admin account, created once at startup when the admins table is empty
 * (ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME / ADMIN_TOTP_SECRET). See AdminBootstrap.
 */
@ConfigurationProperties(prefix = "app.bootstrap-admin")
public record BootstrapAdminProperties(
        @DefaultValue("") String email,
        @DefaultValue("") String password,
        @DefaultValue("Super Admin") String name,
        /** Optional base32 secret: when set, the admin must also enter a 6-digit code from an authenticator app. */
        @DefaultValue("") String totpSecret) {

    public boolean isConfigured() {
        return !isBlank(email) || !isBlank(password);
    }

    static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
