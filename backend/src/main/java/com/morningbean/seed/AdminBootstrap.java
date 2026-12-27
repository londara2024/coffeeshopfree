package com.morningbean.seed;

import com.morningbean.admin.repository.AdminRepository;
import com.morningbean.auth.service.Totp;
import com.morningbean.common.InputRules;
import com.morningbean.config.BootstrapAdminProperties;
import com.morningbean.domain.Admin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the admins table is empty, so a
 * production install (no demo seed) has someone who can log in to the admin site.
 *
 * <p>Runs once: when any admin exists it does nothing, so changing ADMIN_PASSWORD later does NOT
 * change the password (use "change password" in the admin site). Runs after DevSeeder, which only
 * seeds an empty database.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class AdminBootstrap implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    static final int MIN_PASSWORD = 10;
    static final int MAX_EMAIL = 191;
    static final int MAX_NAME = 100;
    /** 80 bits; authenticator apps generate 160. */
    static final int MIN_TOTP_BYTES = 10;

    private final AdminRepository admins;
    private final PasswordEncoder encoder;
    private final BootstrapAdminProperties props;

    public AdminBootstrap(AdminRepository admins, PasswordEncoder encoder, BootstrapAdminProperties props) {
        this.admins = admins;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    public void run(String... args) {
        if (admins.count() > 0) {
            if (props.isConfigured()) {
                log.info("Admin bootstrap skipped: an admin already exists (ADMIN_EMAIL / ADMIN_PASSWORD are only used once; you can remove them)");
            }
            return;
        }
        if (!props.isConfigured()) {
            log.warn("No admin account exists: set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create the first admin");
            return;
        }
        List<String> problems = problems(props);
        if (!problems.isEmpty()) {
            // stop here: starting without any admin would leave the admin site unusable
            throw new IllegalStateException("Cannot create the first admin:\n - " + String.join("\n - ", problems));
        }
        admins.saveAndFlush(newAdmin(props, encoder));
        log.info("Created the first admin {} (2FA {}). You can now remove ADMIN_PASSWORD from the settings.",
                normalizedEmail(props), hasTotp(props) ? "on" : "off");
    }

    static Admin newAdmin(BootstrapAdminProperties p, PasswordEncoder encoder) {
        Admin admin = new Admin();
        admin.setName(isBlank(p.name()) ? "Super Admin" : p.name().trim());
        admin.setEmail(normalizedEmail(p));
        admin.setPasswordHash(encoder.encode(p.password()));
        if (hasTotp(p)) {
            admin.setTwoFactorSecret(p.totpSecret().replaceAll("[\\s=-]", "").toUpperCase(Locale.ROOT));
            admin.setTwoFactorEnabled(true);
        } else {
            admin.setTwoFactorSecret(null);
            admin.setTwoFactorEnabled(false);
        }
        return admin;
    }

    static List<String> problems(BootstrapAdminProperties p) {
        List<String> out = new ArrayList<>();
        String email = normalizedEmail(p);
        if (email.isEmpty()) out.add("ADMIN_EMAIL is empty");
        else if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+") || email.length() > MAX_EMAIL)
            out.add("ADMIN_EMAIL is not a valid email address");
        String password = p.password() == null ? "" : p.password();
        if (password.isEmpty()) out.add("ADMIN_PASSWORD is empty");
        else if (password.length() < MIN_PASSWORD || !InputRules.fitsBcrypt(password))
            out.add("ADMIN_PASSWORD must be at least " + MIN_PASSWORD + " characters (and at most 72 bytes)");
        if (!isBlank(p.name()) && p.name().trim().length() > MAX_NAME)
            out.add("ADMIN_NAME is longer than " + MAX_NAME + " characters");
        if (hasTotp(p)) {
            try {
                if (Totp.base32Decode(p.totpSecret()).length < MIN_TOTP_BYTES)
                    out.add("ADMIN_TOTP_SECRET is too short: use at least 16 base32 characters");
            } catch (IllegalArgumentException e) {
                out.add("ADMIN_TOTP_SECRET is not base32 (letters A-Z and digits 2-7)");
            }
        }
        return out;
    }

    static String normalizedEmail(BootstrapAdminProperties p) {
        return p.email() == null ? "" : p.email().trim().toLowerCase(Locale.ROOT);
    }

    static boolean hasTotp(BootstrapAdminProperties p) {
        return !isBlank(p.totpSecret());
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
