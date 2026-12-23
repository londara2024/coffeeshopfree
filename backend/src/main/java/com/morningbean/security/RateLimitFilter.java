package com.morningbean.security;

import com.morningbean.common.ApiError;
import com.morningbean.common.Msg;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-client-IP request limits, checked before authentication. Sensitive endpoints (login,
 * register, password reset, placing orders, bot setup, uploads) get a tight limit of their own;
 * every API call also counts towards a general limit. Over the limit → 429 + Retry-After.
 *
 * <p>The IP is {@code request.getRemoteAddr()}. Behind a reverse proxy set
 * {@code FORWARD_HEADERS_STRATEGY=native} so Tomcat takes it from X-Forwarded-For (only from
 * trusted proxy addresses), otherwise every user would share the proxy's IP.
 *
 * <p>Not a Spring bean on purpose: it's added to the security chain only, so it runs once.
 */
public class RateLimitFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    record Rule(String name, String method, String pattern, int limit, Duration window) {}

    /** First matching rule applies (plus the general limit below). */
    static final List<Rule> RULES = List.of(
            new Rule("admin-login", "POST", "/api/auth/admin/login", 5, Duration.ofMinutes(1)),
            new Rule("shop-login", "POST", "/api/auth/shop/login", 10, Duration.ofMinutes(1)),
            new Rule("register", "POST", "/api/auth/shop/register", 5, Duration.ofHours(1)),
            new Rule("reset-request", "POST", "/api/auth/shop/forgot-password/request", 5, Duration.ofMinutes(15)),
            new Rule("reset-code", "POST", "/api/auth/shop/forgot-password/*", 10, Duration.ofMinutes(15)),
            new Rule("slug-check", "GET", "/api/auth/shop/slug-available", 60, Duration.ofMinutes(1)),
            // customers in one café often share one Wi-Fi IP, so this stays generous
            new Rule("place-order", "POST", "/api/public/**/orders", 30, Duration.ofMinutes(1)),
            // order history by phone + order number: tight, so order numbers can't be guessed for a known phone
            new Rule("order-lookup", "POST", "/api/public/shops/*/orders/lookup", 10, Duration.ofMinutes(1)),
            new Rule("telegram", "*", "/api/shop/telegram/**", 20, Duration.ofMinutes(1)),
            new Rule("upload", "POST", "/api/shop/{uploads,me/logo,me/payment-qr}", 30, Duration.ofMinutes(1)),
            new Rule("public-read", "GET", "/api/public/**", 600, Duration.ofMinutes(1)));

    /** Every other /api call. */
    static final Rule GENERAL = new Rule("api", "*", "/api/**", 300, Duration.ofMinutes(1));

    private static final AntPathMatcher PATHS = new AntPathMatcher();

    /** JSON bodies are small; anything bigger is refused before it is read (uploads have their own 2 MB limit). */
    static final long MAX_JSON_BYTES = 1_000_000;

    private final RateLimiter limiter;
    private final JsonSecurityHandlers json;

    public RateLimitFilter(RateLimiter limiter, JsonSecurityHandlers json) {
        this.limiter = limiter;
        this.json = json;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return "OPTIONS".equals(request.getMethod()) || !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String type = request.getContentType() == null ? "" : request.getContentType().toLowerCase();
        if (!type.startsWith("multipart/") && request.getContentLengthLong() > MAX_JSON_BYTES) {
            json.write(response, 413, new ApiError("PAYLOAD_TOO_LARGE", Msg.VALIDATION));
            return;
        }
        String ip = request.getRemoteAddr();
        Rule rule = match(request.getMethod(), request.getRequestURI());
        long retryAfter = limiter.hit(rule.name() + ":" + ip, rule.limit(), rule.window());
        if (retryAfter > 0) {
            log.warn("Rate limit '{}' hit by {} on {} {}", rule.name(), ip, request.getMethod(), request.getRequestURI());
            response.setHeader("Retry-After", String.valueOf(retryAfter));
            json.write(response, 429, new ApiError("TOO_MANY_REQUESTS", Msg.RATE_LIMITED));
            return;
        }
        chain.doFilter(request, response);
    }

    static Rule match(String method, String uri) {
        for (Rule r : RULES) {
            if (("*".equals(r.method()) || r.method().equals(method)) && matches(r.pattern(), uri)) return r;
        }
        return GENERAL;
    }

    private static boolean matches(String pattern, String uri) {
        if (pattern.contains("{")) { // tiny brace expansion: /a/{x,y} → /a/x or /a/y
            String head = pattern.substring(0, pattern.indexOf('{'));
            String tail = pattern.substring(pattern.indexOf('}') + 1);
            for (String alt : pattern.substring(pattern.indexOf('{') + 1, pattern.indexOf('}')).split(",")) {
                if (PATHS.match(head + alt + tail, uri)) return true;
            }
            return false;
        }
        return PATHS.match(pattern, uri);
    }
}
