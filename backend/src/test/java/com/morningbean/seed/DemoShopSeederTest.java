package com.morningbean.seed;

import com.morningbean.config.DemoShopProperties;
import com.morningbean.domain.Category;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Product;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DemoShopSeederTest {
    private ShopRepository shops;
    private CategoryRepository categories;
    private ProductRepository products;
    private TransactionTemplate tx;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);

    @BeforeEach
    void setUp() {
        shops = mock(ShopRepository.class);
        categories = mock(CategoryRepository.class);
        products = mock(ProductRepository.class);
        tx = mock(TransactionTemplate.class);
        // run the transaction body directly
        doAnswer(inv -> {
            inv.<java.util.function.Consumer<Object>>getArgument(0).accept(null);
            return null;
        }).when(tx).executeWithoutResult(any());
        when(shops.save(any(Shop.class))).thenAnswer(inv -> {
            Shop s = inv.getArgument(0);
            s.setId(7L);
            return s;
        });
        when(categories.save(any(Category.class))).thenAnswer(inv -> {
            Category c = inv.getArgument(0);
            ReflectionTestUtils.setField(c, "id", 1L);
            return c;
        });
    }

    private DemoShopSeeder seeder(boolean enabled, String phone, String password) {
        return new DemoShopSeeder(shops, categories, products, encoder, tx, new DemoShopProperties(enabled, phone, password));
    }

    @Test
    void disabledDoesNothing() {
        seeder(false, "012345678", "").run();
        verify(shops, never()).save(any());
    }

    @Test
    void createsOnlyTheDemoShopAndItsMenu() {
        seeder(true, "012 345 678", "demo-pass").run();

        ArgumentCaptor<Shop> shop = ArgumentCaptor.forClass(Shop.class);
        verify(shops).save(shop.capture());
        Shop s = shop.getValue();
        assertThat(s.getSlug()).isEqualTo("morningbean");
        assertThat(s.getName()).isEqualTo("Morning Bean");
        assertThat(s.getPhone()).isEqualTo("012345678");
        assertThat(encoder.matches("demo-pass", s.getPasswordHash())).isTrue();
        assertThat(s.getPlanStatus()).isEqualTo(PlanStatus.FREE);
        assertThat(s.getExpiresAt()).isAfter(Instant.now().plus(3650, ChronoUnit.DAYS)); // never closed by the expiry job

        verify(categories, org.mockito.Mockito.times(4)).save(any(Category.class));
        ArgumentCaptor<Product> latte = ArgumentCaptor.forClass(Product.class);
        verify(products).save(latte.capture());
        assertThat(latte.getValue().getShopId()).isEqualTo(7L);
        verify(products).saveAll(anyIterable());
    }

    @Test
    void emptyPasswordMeansNobodyCanLogIn() {
        seeder(true, "012345678", "").run();

        ArgumentCaptor<Shop> shop = ArgumentCaptor.forClass(Shop.class);
        verify(shops).save(shop.capture());
        assertThat(encoder.matches("", shop.getValue().getPasswordHash())).isFalse();
        assertThat(encoder.matches("123456", shop.getValue().getPasswordHash())).isFalse();
    }

    @Test
    void skipsWhenTheShopAlreadyExists() {
        when(shops.existsBySlug("morningbean")).thenReturn(true);
        seeder(true, "012345678", "demo-pass").run();
        verify(shops, never()).save(any());
    }

    @Test
    void skipsWhenThePhoneBelongsToAnotherShop() {
        when(shops.existsByPhone("012345678")).thenReturn(true);
        seeder(true, "012345678", "demo-pass").run();
        verify(shops, never()).save(any());
    }

    @Test
    void invalidSettingsStopTheStartup() {
        assertThatThrownBy(() -> seeder(true, "12", "demo-pass").run()).hasMessageContaining("DEMO_SHOP_PHONE");
        assertThatThrownBy(() -> seeder(true, "012345678", "123").run()).hasMessageContaining("DEMO_SHOP_PASSWORD");
        verify(shops, never()).save(any());
    }
}
