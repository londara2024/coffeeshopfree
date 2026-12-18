package com.morningbean.security;

import com.morningbean.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Issues and parses HS256 JWTs. Access tokens carry {@code sub} (shop/admin id) and {@code role};
 * password reset tokens carry {@code purpose=pwd_reset} and the verified OTP id, and are never
 * accepted as access tokens.
 */
@Service
public class JwtService {
    public static final String CLAIM_ROLE = "role";
    public static final String CLAIM_PURPOSE = "purpose";
    public static final String CLAIM_OTP_ID = "oid";
    /** Account token_version when the token was issued; must still match the database. */
    public static final String CLAIM_VERSION = "ver";
    public static final String PURPOSE_PWD_RESET = "pwd_reset";

    private final SecretKey key;
    private final Duration shopTtl;
    private final Duration adminTtl;
    private final Duration resetTtl;
    private final Clock clock;

    @Autowired
    public JwtService(AppProperties props) {
        this(props.jwt().secret(), props.jwt().shopTokenTtl(), props.jwt().adminTokenTtl(),
                props.jwt().resetTokenTtl(), Clock.systemUTC());
    }

    public JwtService(String secret, Duration shopTtl, Duration adminTtl, Duration resetTtl, Clock clock) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("app.jwt.secret (JWT_SECRET) must be at least 32 bytes");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.shopTtl = shopTtl;
        this.adminTtl = adminTtl;
        this.resetTtl = resetTtl;
        this.clock = clock;
    }

    public String issueAccessToken(long subjectId, Role role) {
        return issueAccessToken(subjectId, role, 0);
    }

    public String issueAccessToken(long subjectId, Role role, int tokenVersion) {
        Duration ttl = role == Role.ADMIN ? adminTtl : shopTtl;
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(Long.toString(subjectId))
                .claim(CLAIM_ROLE, role.name())
                .claim(CLAIM_VERSION, tokenVersion)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    public String issueResetToken(long shopId, long otpId) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(Long.toString(shopId))
                .claim(CLAIM_PURPOSE, PURPOSE_PWD_RESET)
                .claim(CLAIM_OTP_ID, otpId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(resetTtl)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /** Principal plus the token_version it was issued with (-1 = token predates versions). */
    public record AccessClaims(AuthPrincipal principal, int version) {}

    /** @return the principal for a valid access token; empty for invalid, expired or reset tokens. */
    public Optional<AuthPrincipal> parseAccessToken(String token) {
        return parseAccessClaims(token).map(AccessClaims::principal);
    }

    public Optional<AccessClaims> parseAccessClaims(String token) {
        return parse(token).flatMap(c -> {
            if (c.get(CLAIM_PURPOSE) != null) return Optional.empty();
            String role = c.get(CLAIM_ROLE, String.class);
            if (role == null || c.getSubject() == null) return Optional.empty();
            try {
                Integer ver = c.get(CLAIM_VERSION, Integer.class);
                return Optional.of(new AccessClaims(
                        new AuthPrincipal(Long.parseLong(c.getSubject()), Role.valueOf(role)), ver == null ? -1 : ver));
            } catch (IllegalArgumentException e) {
                return Optional.empty();
            }
        });
    }

    public record ResetClaims(long shopId, long otpId) {}

    public Optional<ResetClaims> parseResetToken(String token) {
        return parse(token).flatMap(c -> {
            if (!PURPOSE_PWD_RESET.equals(c.get(CLAIM_PURPOSE, String.class))) return Optional.empty();
            Number otpId = c.get(CLAIM_OTP_ID, Number.class);
            if (otpId == null || c.getSubject() == null) return Optional.empty();
            try {
                return Optional.of(new ResetClaims(Long.parseLong(c.getSubject()), otpId.longValue()));
            } catch (NumberFormatException e) {
                return Optional.empty();
            }
        });
    }

    private Optional<Claims> parse(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        try {
            return Optional.of(Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload());
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
