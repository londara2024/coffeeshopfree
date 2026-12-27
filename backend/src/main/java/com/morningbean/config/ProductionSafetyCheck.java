package com.morningbean.config;

import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationStartedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Refuses to start with development settings when {@code APP_ENV=production}; in development it
 * only logs a warning. Catches the classic "deployed with the defaults" mistakes.
 */
@Component
public class ProductionSafetyCheck {
    private static final Logger log = LoggerFactory.getLogger(ProductionSafetyCheck.class);
    static final String DEV_JWT_SECRET = "dev-only-morning-bean-jwt-secret-change-me-0123456789";
    static final String DEV_WEBHOOK_SECRET = "dev-webhook-secret";
    static final String DEV_DB_PASSWORD = "morningbean";
    /** The demo Bakong account in application.yml; "devb" is not a real bank. */
    static final String DEV_BAKONG_SUFFIX = "@devb";

    private final AppProperties props;
    private final Environment env;

    public ProductionSafetyCheck(AppProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @EventListener(ApplicationStartedEvent.class)
    public void check() {
        List<String> problems = problems(props, env.getProperty("springdoc.api-docs.enabled", Boolean.class, true),
                env.getProperty("spring.datasource.password", ""));
        if (props.isProduction() && props.security().allowHttpUrls()) {
            log.warn("APP_ALLOW_HTTP_URLS=true: site addresses may use http:// (private network only; logins are not encrypted)");
        }
        if (props.isProduction() && props.security().allowSwagger()
                && env.getProperty("springdoc.api-docs.enabled", Boolean.class, true)) {
            log.warn("APP_ALLOW_SWAGGER=true: the API description (/swagger-ui.html) is open to everyone who can reach the API");
        }
        if (problems.isEmpty()) return;
        if (props.isProduction()) {
            throw new IllegalStateException("Unsafe settings for APP_ENV=production:\n - " + String.join("\n - ", problems));
        }
        log.warn("Development settings in use (fine locally, NOT for production):\n - {}", String.join("\n - ", problems));
    }

    /** https:// and not this machine (localhost / 127.0.0.1). */
    static boolean isPublicHttps(String url) {
        return isPublicUrl(url, false);
    }

    /** Not this machine (localhost / 127.0.0.1), and https:// (or also http:// when allowHttp). */
    static boolean isPublicUrl(String url, boolean allowHttp) {
        if (url == null) return false;
        String u = url.trim().toLowerCase(java.util.Locale.ROOT);
        boolean scheme = u.startsWith("https://") || (allowHttp && u.startsWith("http://"));
        return scheme && !u.contains("localhost") && !u.contains("127.0.0.1");
    }

    static List<String> problems(AppProperties p, boolean swaggerEnabled, String dbPassword) {
        List<String> out = new ArrayList<>();
        String secret = p.jwt().secret();
        if (DEV_JWT_SECRET.equals(secret) || secret.length() < 32)
            out.add("JWT_SECRET is the development default (or too short): set a long random value");
        if (p.seed().enabled())
            out.add("SEED_ENABLED=true creates demo accounts with known passwords: set SEED_ENABLED=false");
        if (p.encryptionKey() == null || p.encryptionKey().isBlank())
            out.add("APP_ENCRYPTION_KEY is empty: set a long random value (and never change it)");
        if (swaggerEnabled && !p.security().allowSwagger())
            out.add("SWAGGER_ENABLED=true publishes the full API description: set SWAGGER_ENABLED=false (or APP_ALLOW_SWAGGER=true to keep it on purpose)");
        if (!p.telegram().botToken().isBlank() && DEV_WEBHOOK_SECRET.equals(p.telegram().webhookSecret()))
            out.add("TELEGRAM_WEBHOOK_SECRET is the development default: set a long random value");
        if (p.cors().allowedOrigins().stream().anyMatch(o -> o.contains("localhost") || o.contains("127.0.0.1") || o.equals("*")))
            out.add("CORS_ALLOWED_ORIGINS contains localhost or *: list only your real https:// site addresses");
        // Menu links and QR codes are built from CLIENT_BASE_URL; once printed, a wrong address can't be fixed.
        boolean allowHttp = p.security().allowHttpUrls();
        String hint = allowHttp ? "" : " (private network without https: APP_ALLOW_HTTP_URLS=true)";
        if (!isPublicUrl(p.clientBaseUrl(), allowHttp))
            out.add("CLIENT_BASE_URL is " + p.clientBaseUrl() + ": set the customer site's real https:// address (menu links and QR codes use it)" + hint);
        if (!isPublicUrl(p.publicBaseUrl(), allowHttp))
            out.add("PUBLIC_BASE_URL is " + p.publicBaseUrl() + ": set the API's real https:// address (uploaded image links use it)" + hint);
        if (dbPassword == null || dbPassword.isBlank() || DEV_DB_PASSWORD.equals(dbPassword) || dbPassword.length() < 12)
            out.add("DB_PASSWORD is the development default (or shorter than 12 characters): set a long random value");
        if (p.platform().effectiveKhqr() == null)
            out.add("No valid KHQR for subscription payments: set PLATFORM_BAKONG_ACCOUNT (name@bank) or a valid PLATFORM_KHQR_PAYLOAD");
        else if ((p.platform().khqrPayload() == null || p.platform().khqrPayload().isBlank())
                && p.platform().bakongAccount().trim().endsWith(DEV_BAKONG_SUFFIX))
            out.add("PLATFORM_BAKONG_ACCOUNT is the demo account: set your real Bakong account id");
        if (!p.security().rateLimitEnabled())
            out.add("Rate limiting is switched off (APP_RATE_LIMIT_ENABLED=false)");
        return out;
    }
}
