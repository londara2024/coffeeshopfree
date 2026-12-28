package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.domain.AdminActivityLog;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import com.morningbean.shop.service.UploadService;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminShopDeleteServiceTest {
    private ShopRepository shops;
    private OrderRepository orders;
    private ProductRepository products;
    private SubscriptionPaymentRepository payments;
    private AdminActivityLogRepository logs;
    private UploadService uploads;
    private AdminShopDeleteService service;
    private Shop shop;

    @BeforeEach
    void setUp() {
        shops = mock(ShopRepository.class);
        orders = mock(OrderRepository.class);
        products = mock(ProductRepository.class);
        payments = mock(SubscriptionPaymentRepository.class);
        logs = mock(AdminActivityLogRepository.class);
        uploads = mock(UploadService.class);
        service = new AdminShopDeleteService(shops, orders, products, payments, logs, uploads);

        shop = new Shop();
        shop.setId(5L);
        shop.setName("Brown Roast");
        shop.setSlug("brown-roast");
        shop.setPhone("011200301");
        shop.setLogoUrl("http://localhost:8081/uploads/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png");
        when(shops.lockById(5L)).thenReturn(Optional.of(shop));
        when(orders.countByShopId(5L)).thenReturn(14L);
        when(products.countByShopIdAndDeletedAtIsNull(5L)).thenReturn(7L);
        when(products.findImageUrlsByShop(5L)).thenReturn(List.of("http://x/uploads/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.jpg"));
        when(payments.findByShopIdOrderByCreatedAtDescIdDesc(5L)).thenReturn(List.of());
    }

    @Test
    void deletesTheShopLogsItAndRemovesItsImages() {
        AdminDtos.DeletedShop result = service.delete(1L, 5L, " Brown-Roast ");

        verify(shops).delete(shop);
        assertThat(result.orders()).isEqualTo(14);
        assertThat(result.products()).isEqualTo(7);
        ArgumentCaptor<AdminActivityLog> log = ArgumentCaptor.forClass(AdminActivityLog.class);
        verify(logs).save(log.capture());
        assertThat(log.getValue().getAction()).isEqualTo("shop.delete");
        // no transaction in a unit test: files are removed right away
        verify(uploads).deleteStored("http://localhost:8081/uploads/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png");
        verify(uploads).deleteStored("http://x/uploads/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.jpg");
    }

    @Test
    void wrongConfirmationDeletesNothing() {
        assertThatThrownBy(() -> service.delete(1L, 5L, "other-shop")).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.delete(1L, 5L, null)).isInstanceOf(ApiException.class);
        verify(shops, never()).delete(any(Shop.class));
        verify(logs, never()).save(any());
        verify(uploads, never()).deleteStored(any());
    }

    @Test
    void unknownShopIs404() {
        when(shops.lockById(9L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.delete(1L, 9L, "x")).isInstanceOf(ApiException.class);
        verify(shops, never()).delete(any(Shop.class));
    }
}
