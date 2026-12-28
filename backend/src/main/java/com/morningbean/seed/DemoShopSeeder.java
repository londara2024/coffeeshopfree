package com.morningbean.seed;

import com.morningbean.common.InputRules;
import com.morningbean.config.DemoShopProperties;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * DEMO_SHOP_ENABLED=true: creates ONLY the Morning Bean demo shop with its menu (no admin, no orders,
 * no payments, no other shops), so the home page's "demo menu" button works in production.
 *
 * <p>Runs once: it does nothing when a shop with the slug morningbean exists (also a deleted one, so
 * an admin's delete is respected) or after DevSeeder already created it. The shop never expires.
 */
@Component
@Order(1) // after DevSeeder (which creates the same shop with full dev data)
public class DemoShopSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoShopSeeder.class);

    private final ShopRepository shops;
    private final CategoryRepository categories;
    private final ProductRepository products;
    private final PasswordEncoder encoder;
    private final TransactionTemplate tx;
    private final DemoShopProperties props;

    public DemoShopSeeder(ShopRepository shops, CategoryRepository categories, ProductRepository products,
                          PasswordEncoder encoder, TransactionTemplate tx, DemoShopProperties props) {
        this.shops = shops;
        this.categories = categories;
        this.products = products;
        this.encoder = encoder;
        this.tx = tx;
        this.props = props;
    }

    @Override
    public void run(String... args) {
        if (!props.enabled()) return;
        if (shops.existsBySlug(DemoMenu.SLUG)) {
            log.info("Demo shop skipped: the shop '{}' already exists", DemoMenu.SLUG);
            return;
        }
        String phone = InputRules.normalizePhone(props.phone() == null ? "" : props.phone());
        if (!InputRules.isValidPhone(phone)) {
            throw new IllegalStateException("Cannot create the demo shop: DEMO_SHOP_PHONE must be 8-15 digits");
        }
        if (shops.existsByPhone(phone)) {
            log.warn("Demo shop skipped: the phone {} already belongs to another shop (set DEMO_SHOP_PHONE)", phone);
            return;
        }
        String password = props.password() == null ? "" : props.password();
        boolean canLogIn = !password.isEmpty();
        if (canLogIn && !InputRules.isValidPassword(password)) {
            throw new IllegalStateException("Cannot create the demo shop: DEMO_SHOP_PASSWORD must be at least "
                    + InputRules.PASSWORD_MIN + " characters");
        }
        // no password set: a random one nobody knows, so the demo shop can't be logged in to
        String hash = encoder.encode(canLogIn ? password : InputRules.randomHex(32));

        tx.executeWithoutResult(status -> {
            Shop shop = newShop(phone, hash, Instant.now());
            shops.save(shop);
            DemoMenu.create(shop.getId(), categories, products);
        });
        log.info("Created the demo shop '{}' (menu only). Owner login: {}", DemoMenu.SLUG,
                canLogIn ? "phone " + phone + " with DEMO_SHOP_PASSWORD" : "off (DEMO_SHOP_PASSWORD is empty)");
    }

    static Shop newShop(String phone, String passwordHash, Instant now) {
        Shop shop = new Shop();
        shop.setName(DemoMenu.NAME);
        shop.setSlug(DemoMenu.SLUG);
        shop.setPhone(phone);
        shop.setPasswordHash(passwordHash);
        shop.setPlanStatus(PlanStatus.FREE);
        // the nightly expiry job closes shops past expiresAt: keep the demo open
        Instant never = now.plus(36500, ChronoUnit.DAYS);
        shop.setTrialEndsAt(never);
        shop.setExpiresAt(never);
        shop.setCreatedAt(now);
        shop.setNextOrderNo(1001);
        return shop;
    }
}
