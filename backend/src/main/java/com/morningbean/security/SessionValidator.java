package com.morningbean.security;

import com.morningbean.admin.repository.AdminRepository;
import com.morningbean.shop.repository.ShopRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Checks on every authenticated request that the account behind a token still exists (shop not
 * deleted) and that the token's version equals the account's current token_version. One primary-key
 * lookup per request; revocation takes effect immediately.
 */
@Component
public class SessionValidator {
    private final ShopRepository shops;
    private final AdminRepository admins;

    public SessionValidator(ShopRepository shops, AdminRepository admins) {
        this.shops = shops;
        this.admins = admins;
    }

    @Transactional(readOnly = true)
    public boolean isCurrent(AuthPrincipal p, int tokenVersion) {
        if (tokenVersion < 0) return false; // issued before revocation existed: log in again
        var current = p.role() == Role.SHOP ? shops.findTokenVersion(p.id()) : admins.findTokenVersion(p.id());
        return current.map(v -> v == tokenVersion).orElse(false);
    }
}
