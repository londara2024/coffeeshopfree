package com.morningbean.seed;

import com.morningbean.admin.service.AdminService;
import com.morningbean.common.AppTime;
import com.morningbean.common.InputRules;
import com.morningbean.domain.Admin;
import com.morningbean.domain.Category;
import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderItem;
import com.morningbean.domain.OrderItemAddon;
import com.morningbean.domain.OrderStatus;
import com.morningbean.domain.OrderType;
import com.morningbean.domain.PaymentMethod;
import com.morningbean.domain.PaymentQrType;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Shop;
import com.morningbean.domain.Size;
import com.morningbean.domain.SubscriptionMethod;
import com.morningbean.domain.SubscriptionPayment;
import com.morningbean.domain.SubscriptionPaymentStatus;
import com.morningbean.admin.repository.AdminRepository;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Development data. Runs when {@code app.seed.enabled=true} and the admins table is empty.
 */
@Component
@Order(0) // before AdminBootstrap, which skips once any admin exists
@ConditionalOnProperty(prefix = "app.seed", name = "enabled", havingValue = "true", matchIfMissing = true)
public class DevSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DevSeeder.class);

    private final AdminRepository admins;
    private final ShopRepository shops;
    private final CategoryRepository categories;
    private final ProductRepository products;
    private final OrderRepository orders;
    private final SubscriptionPaymentRepository payments;
    private final PasswordEncoder encoder;
    private final TransactionTemplate tx;

    public DevSeeder(AdminRepository admins, ShopRepository shops, CategoryRepository categories,
                     ProductRepository products, OrderRepository orders, SubscriptionPaymentRepository payments,
                     PasswordEncoder encoder, TransactionTemplate tx) {
        this.admins = admins;
        this.shops = shops;
        this.categories = categories;
        this.products = products;
        this.orders = orders;
        this.payments = payments;
        this.encoder = encoder;
        this.tx = tx;
    }

    @Override
    public void run(String... args) {
        if (admins.count() > 0) {
            log.info("Seed skipped: admins table is not empty");
            return;
        }
        tx.executeWithoutResult(status -> seed());
        log.info("Seeded dev data: admin admin@morningbean.local / Admin@123, shop 012345678 / 123456 (slug morningbean)");
    }

    private void seed() {
        Instant now = Instant.now();
        String shopPassword = encoder.encode("123456");

        Admin admin = new Admin();
        admin.setName("Super Admin");
        admin.setEmail("admin@morningbean.local");
        admin.setPasswordHash(encoder.encode("Admin@123"));
        admin.setTwoFactorSecret("JBSWY3DPEHPK3PXP");
        admin.setTwoFactorEnabled(false);
        admins.save(admin);

        // ---------------------------------------------------------------- demo shop
        Shop demo = new Shop();
        demo.setName("Morning Bean");
        demo.setSlug("morningbean");
        demo.setPhone("012345678");
        demo.setPasswordHash(shopPassword);
        demo.setPaymentQrType(PaymentQrType.KHQR);
        demo.setTelegramUsername("@morningbean_shop");
        demo.setPlanStatus(PlanStatus.FREE);
        demo.setTrialEndsAt(now.plus(23, ChronoUnit.DAYS));
        demo.setExpiresAt(now.plus(23, ChronoUnit.DAYS));
        demo.setCreatedAt(now.minus(67, ChronoUnit.DAYS));
        demo.setNextOrderNo(1001);
        shops.save(demo);
        long sid = demo.getId();

        Category coffee = category(sid, "កាហ្វេ", 1);
        Category tea = category(sid, "តែ", 2);
        category(sid, "ទឹកផ្លែឈើ", 3);
        Category bakery = category(sid, "នំ", 4);

        Product latte = product(sid, coffee, "ឡាតេទឹកកក", "កាហ្វេអេស្ប្រេសូ ជាមួយទឹកដោះគោស្រស់ និងទឹកកក", true, 1);
        latte.addSize(new ProductSize(Size.S, usd("1.25"), 5000, false));
        latte.addSize(new ProductSize(Size.M, usd("1.50"), 6000, true));
        latte.addSize(new ProductSize(Size.L, usd("2.00"), 8000, false));
        latte.addAddon(new ProductAddon("គុជ", usd("0"), 0, 1));
        latte.addAddon(new ProductAddon("ក្រែមឈីស", usd("0"), 0, 2));
        products.save(latte);

        Product americano = single(sid, coffee, "អាមេរិកាណូ", "1.25", 5000, true, 2);
        Product milkCoffee = single(sid, coffee, "កាហ្វេទឹកដោះគោ", "1.00", 4000, true, 3);
        Product greenTea = single(sid, tea, "តែបៃតងទឹកដោះគោ", "1.75", 7000, true, 4);
        Product bubbleTea = single(sid, tea, "តែគុជ", "2.00", 8000, true, 5);
        bubbleTea.setOutOfStock(true);
        bubbleTea.setVisible(false);
        Product cappuccino = single(sid, coffee, "កាពូឈីណូក្តៅ", "1.50", 6000, true, 6);
        Product croissant = single(sid, bakery, "នំក្រូសង់", "1.75", 7000, false, 7);
        products.saveAll(List.of(americano, milkCoffee, greenTea, bubbleTea, cappuccino, croissant));
        products.flush();

        // ---------------------------------------------------------------- demo orders
        Instant startOfToday = AppTime.startOfDay(AppTime.today());
        LocalDate firstOfMonth = AppTime.today().withDayOfMonth(1);
        int orderNo = 1001;

        // earlier this month (for the monthly totals / top products)
        int earlierDays = AppTime.today().getDayOfMonth() - 1;
        for (int d = 1; d <= Math.min(earlierDays, 8); d++) {
            Instant at = AppTime.startOfDay(firstOfMonth.plusDays(d - 1)).plus(Duration.ofHours(8 + d % 5));
            CustomerOrder o = order(sid, orderNo++, at, d % 2 == 0 ? "ដារ៉ា" : null, "0129" + (10000 + d * 37),
                    d % 3 == 0 ? OrderType.TAKEAWAY : OrderType.DINE_IN,
                    d % 2 == 0 ? PaymentMethod.KHQR : PaymentMethod.CASH, OrderStatus.COMPLETED, true);
            line(o, latte, Size.M, 50, 1 + d % 2, null, List.of());
            line(o, americano, Size.ONE, 25, 1, null, List.of());
            finish(o);
        }

        // today: 6 orders, mixed statuses and payment methods
        record Spec(int minutesAgo, String name, String phone, OrderType type, PaymentMethod pay,
                    OrderStatus status, boolean paid) {}
        List<Spec> specs = List.of(
                new Spec(170, "សុខ ដារ៉ា", "012345678", OrderType.DINE_IN, PaymentMethod.CASH, OrderStatus.COMPLETED, true),
                new Spec(140, "ចាន់ ថា", "098765432", OrderType.TAKEAWAY, PaymentMethod.KHQR, OrderStatus.COMPLETED, true),
                new Spec(95, null, "070112233", OrderType.DINE_IN, PaymentMethod.CASH, OrderStatus.CANCELLED, false),
                new Spec(40, "ស្រីនាង", "016554433", OrderType.TAKEAWAY, PaymentMethod.KHQR, OrderStatus.PREPARING, true),
                new Spec(12, "វិចិត្រ", "085667788", OrderType.DINE_IN, PaymentMethod.CASH, OrderStatus.NEW, false),
                new Spec(3, null, "011223344", OrderType.TAKEAWAY, PaymentMethod.KHQR, OrderStatus.NEW, false));
        for (int i = 0; i < specs.size(); i++) {
            Spec s = specs.get(i);
            Instant at = now.minus(s.minutesAgo(), ChronoUnit.MINUTES);
            if (at.isBefore(startOfToday)) at = startOfToday.plus(i + 1L, ChronoUnit.MINUTES);
            CustomerOrder o = order(sid, orderNo++, at, s.name(), s.phone(), s.type(), s.pay(), s.status(), s.paid());
            switch (i) {
                case 0 -> {
                    line(o, latte, Size.M, 50, 2, "ទឹកកកតិច", List.of(latte.getAddons().get(0)));
                    line(o, croissant, Size.ONE, null, 1, null, List.of());
                }
                case 1 -> line(o, greenTea, Size.ONE, 75, 2, null, List.of());
                case 2 -> line(o, americano, Size.ONE, 0, 1, null, List.of());
                case 3 -> {
                    line(o, latte, Size.L, 100, 1, null, List.of(latte.getAddons().get(1)));
                    line(o, milkCoffee, Size.ONE, 50, 1, "ផ្អែមតិច", List.of());
                }
                case 4 -> line(o, cappuccino, Size.ONE, 25, 1, null, List.of());
                default -> {
                    line(o, latte, Size.S, 50, 1, null, List.of());
                    line(o, croissant, Size.ONE, null, 2, null, List.of());
                }
            }
            finish(o);
        }
        demo.setNextOrderNo(orderNo);

        // 3 VERIFIED subscription payments for the demo shop
        for (int i = 3; i >= 1; i--) {
            Instant reviewed = now.minus(30L * (i - 1) + 2, ChronoUnit.DAYS);
            LocalDate start = AppTime.localDate(reviewed);
            payment(sid, "BK-" + start.toString().replace("-", "") + "-" + (1000 + i * 111),
                    SubscriptionPaymentStatus.VERIFIED, reviewed.minus(1, ChronoUnit.HOURS), reviewed,
                    admin.getId(), start, start.plusMonths(1).minusDays(1));
        }

        // ---------------------------------------------------------------- other shops
        record ShopSpec(String name, String slug, String phone, PlanStatus status, ClosedReason reason,
                        int createdDaysAgo, int expiresInDays, boolean paidBefore) {}
        List<ShopSpec> others = List.of(
                new ShopSpec("Brown Roast", "brown-roast", "011200301", PlanStatus.PAID, null, 160, 20, true),
                new ShopSpec("កាហ្វេភ្នំពេញ", "kafe-phnompenh", "011200302", PlanStatus.FREE, null, 30, 60, false),
                new ShopSpec("Lotus Tea & Coffee", "lotus-tea", "011200303", PlanStatus.CLOSED, ClosedReason.EXPIRED, 120, -30, false),
                new ShopSpec("Tube Cafe", "tube-cafe", "011200304", PlanStatus.PAID, null, 200, 9, true),
                new ShopSpec("កាហ្វេអង្គរ", "kafe-angkor", "011200305", PlanStatus.FREE, null, 85, 5, false),
                new ShopSpec("Green Matcha House", "green-matcha", "011200306", PlanStatus.CLOSED, ClosedReason.ADMIN, 140, 12, true),
                new ShopSpec("Kafe Toul Kork", "kafe-toul-kork", "011200307", PlanStatus.FREE, null, 10, 80, false),
                new ShopSpec("Mekong Brew", "mekong-brew", "011200308", PlanStatus.CLOSED, ClosedReason.EXPIRED, 100, -10, false));
        Map<String, Shop> bySlug = new LinkedHashMap<>();
        for (ShopSpec s : others) {
            Shop shop = new Shop();
            shop.setName(s.name());
            shop.setSlug(s.slug());
            shop.setPhone(s.phone());
            shop.setPasswordHash(shopPassword);
            shop.setPlanStatus(s.status());
            shop.setClosedReason(s.reason());
            Instant created = now.minus(s.createdDaysAgo(), ChronoUnit.DAYS);
            shop.setCreatedAt(created);
            shop.setTrialEndsAt(created.plus(90, ChronoUnit.DAYS));
            shop.setExpiresAt(now.plus(s.expiresInDays(), ChronoUnit.DAYS));
            shops.save(shop);
            bySlug.put(s.slug(), shop);
            Category c = category(shop.getId(), "កាហ្វេ", 1);
            products.save(single(shop.getId(), c, "កាហ្វេទឹកដោះគោ", "1.00", 4000, true, 1));
            if (s.paidBefore()) {
                Instant reviewed = now.minus(s.createdDaysAgo() - 95L, ChronoUnit.DAYS);
                LocalDate start = AppTime.localDate(reviewed);
                AdminService.Period period = AdminService.extend(reviewed, reviewed, 1);
                payment(shop.getId(), "BK-" + start.toString().replace("-", "") + "-" + (5000 + shop.getId()),
                        SubscriptionPaymentStatus.VERIFIED, reviewed.minus(3, ChronoUnit.HOURS), reviewed,
                        admin.getId(), period.start(), period.end());
            }
        }

        // 3 PENDING payments waiting for the admin
        String today = AppTime.today().toString().replace("-", "");
        payment(bySlug.get("brown-roast").getId(), "BK-" + today + "-9412", SubscriptionPaymentStatus.PENDING,
                now.minus(2, ChronoUnit.HOURS), null, null, null, null);
        payment(bySlug.get("kafe-angkor").getId(), "BK-" + today + "-7731", SubscriptionPaymentStatus.PENDING,
                now.minus(5, ChronoUnit.HOURS), null, null, null, null);
        payment(bySlug.get("lotus-tea").getId(), "ABA-" + today + "-3058", SubscriptionPaymentStatus.PENDING,
                now.minus(26, ChronoUnit.HOURS), null, null, null, null);
        payments.findAll().stream()
                .filter(p -> p.getReferenceNo().startsWith("ABA-"))
                .forEach(p -> p.setMethod(SubscriptionMethod.ABA));
    }

    // ---------------------------------------------------------------- helpers

    private static BigDecimal usd(String v) {
        return new BigDecimal(v).setScale(2);
    }

    private Category category(long shopId, String name, int sort) {
        Category c = new Category();
        c.setShopId(shopId);
        c.setName(name);
        c.setSortOrder(sort);
        return categories.save(c);
    }

    private static Product product(long shopId, Category c, String name, String description, boolean sugar, int sort) {
        Product p = new Product();
        p.setShopId(shopId);
        p.setCategoryId(c.getId());
        p.setName(name);
        p.setDescription(description);
        p.setImageUrl(null);
        p.setHasSugarLevel(sugar);
        p.setVisible(true);
        p.setOutOfStock(false);
        p.setSortOrder(sort);
        return p;
    }

    private static Product single(long shopId, Category c, String name, String priceUsd, int priceKhr,
                                  boolean sugar, int sort) {
        Product p = product(shopId, c, name, null, sugar, sort);
        p.addSize(new ProductSize(Size.ONE, usd(priceUsd), priceKhr, true));
        return p;
    }

    private static CustomerOrder order(long shopId, int no, Instant at, String name, String phone, OrderType type,
                                       PaymentMethod pay, OrderStatus status, boolean paid) {
        CustomerOrder o = new CustomerOrder();
        o.setShopId(shopId);
        o.setOrderNo(no);
        o.setCreatedAt(at);
        o.setCustomerName(name);
        o.setCustomerPhone(phone);
        o.setOrderType(type);
        o.setPaymentMethod(pay);
        o.setStatus(status);
        o.setPaid(paid);
        o.setPublicToken(InputRules.randomHex(16));
        if (status == OrderStatus.COMPLETED) o.setCompletedAt(at.plus(8, ChronoUnit.MINUTES));
        return o;
    }

    private static void line(CustomerOrder o, Product p, Size size, Integer sugar, int qty, String note,
                             List<ProductAddon> addons) {
        ProductSize ps = p.getSizes().stream().filter(s -> s.getSize() == size).findFirst()
                .orElse(p.getSizes().get(0));
        BigDecimal unitUsd = ps.getPriceUsd();
        int unitKhr = ps.getPriceKhr();
        List<OrderItemAddon> chosen = new ArrayList<>();
        for (ProductAddon a : addons) {
            unitUsd = unitUsd.add(a.getPriceUsd());
            unitKhr += a.getPriceKhr();
            chosen.add(new OrderItemAddon(a.getId(), a.getName(), a.getPriceUsd(), a.getPriceKhr()));
        }
        OrderItem item = new OrderItem();
        item.setProductId(p.getId());
        item.setProductName(p.getName());
        item.setSize(ps.getSize());
        item.setSugarLevel(p.isHasSugarLevel() ? sugar : null);
        item.setQuantity(qty);
        item.setNote(note);
        item.setUnitPriceUsd(unitUsd);
        item.setUnitPriceKhr(unitKhr);
        item.setLineTotalUsd(unitUsd.multiply(BigDecimal.valueOf(qty)));
        item.setLineTotalKhr(unitKhr * qty);
        chosen.forEach(item::addAddon);
        o.addItem(item);
    }

    private void finish(CustomerOrder o) {
        BigDecimal usd = BigDecimal.ZERO;
        int khr = 0;
        for (OrderItem i : o.getItems()) {
            usd = usd.add(i.getLineTotalUsd());
            khr += i.getLineTotalKhr();
        }
        o.setTotalUsd(usd);
        o.setTotalKhr(khr);
        orders.save(o);
    }

    private void payment(long shopId, String ref, SubscriptionPaymentStatus status, Instant created, Instant reviewed,
                         Long reviewer, LocalDate start, LocalDate end) {
        SubscriptionPayment p = new SubscriptionPayment();
        p.setShopId(shopId);
        p.setAmountUsd(usd("1.00"));
        p.setMonths(1);
        p.setMethod(SubscriptionMethod.KHQR_BAKONG);
        p.setReferenceNo(ref);
        p.setStatus(status);
        p.setCreatedAt(created);
        p.setReviewedAt(reviewed);
        p.setReviewedBy(reviewer);
        p.setPeriodStart(start);
        p.setPeriodEnd(end);
        payments.save(p);
    }
}
