package com.morningbean.security;

import com.morningbean.common.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** Access to the authenticated principal set by {@link JwtAuthFilter}. */
public final class CurrentUser {
    private CurrentUser() {}

    public static AuthPrincipal principal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthPrincipal p) return p;
        throw ApiException.unauthorized();
    }

    public static long shopId() {
        AuthPrincipal p = principal();
        if (p.role() != Role.SHOP) throw ApiException.unauthorized();
        return p.id();
    }

    public static long adminId() {
        AuthPrincipal p = principal();
        if (p.role() != Role.ADMIN) throw ApiException.unauthorized();
        return p.id();
    }
}
