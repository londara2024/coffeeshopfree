package com.morningbean.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.DtoMapper;
import com.morningbean.domain.ClosedReason;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Shop;
import com.morningbean.domain.SubscriptionPaymentStatus;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AdminServiceExpiryTest {

    private ShopRepository shops;
    private SubscriptionPaymentRepository payments;
    private AdminActivityLogRepository logs;
    private AdminService service;
    private Shop shop;

    @BeforeEach
    void setUp() {
        shops = mock(ShopRepository.class);
        payments = mock(SubscriptionPaymentRepository.class);
        logs = mock(AdminActivityLogRepository.class);
        service = new AdminService(shops, payments, mock(OrderRepository.class), mock(ProductRepository.class),
                logs, mock(DtoMapper.class));
        shop = new Shop();
        shop.setId(7L);
        shop.setPlanStatus(PlanStatus.PAID);
        shop.setTrialEndsAt(Instant.now().minus(Duration.ofDays(60)));
        shop.setExpiresAt(Instant.now().plus(Duration.ofDays(3)));
        when(shops.lockById(7L)).thenReturn(Optional.of(shop));
    }

    @Test
    void setsTheChosenDayAndKeepsTheTimeOfDay() {
        Instant before = shop.getExpiresAt();
        LocalDate day = AppTime.today().plusDays(40);
        service.updateExpiry(1L, 7L, day);
        assertThat(shop.getExpiresAt().atZone(AppTime.ZONE).toLocalDate()).isEqualTo(day);
        assertThat(shop.getExpiresAt().atZone(AppTime.ZONE).toLocalTime())
                .isEqualTo(before.atZone(AppTime.ZONE).toLocalTime());
        assertThat(shop.getPlanStatus()).isEqualTo(PlanStatus.PAID);
        verify(logs).save(any());
    }

    @Test
    void expiredShopOpensAgainWithAFutureDay() {
        shop.setPlanStatus(PlanStatus.CLOSED);
        shop.setClosedReason(ClosedReason.EXPIRED);
        when(payments.existsByShopIdAndStatus(7L, SubscriptionPaymentStatus.VERIFIED)).thenReturn(true);
        service.updateExpiry(1L, 7L, AppTime.today().plusMonths(1));
        assertThat(shop.getPlanStatus()).isEqualTo(PlanStatus.PAID);
        assertThat(shop.getClosedReason()).isNull();
    }

    @Test
    void expiredShopInItsTrialOpensAsFree() {
        shop.setPlanStatus(PlanStatus.CLOSED);
        shop.setClosedReason(ClosedReason.EXPIRED);
        shop.setTrialEndsAt(Instant.now().plus(Duration.ofDays(30)));
        service.updateExpiry(1L, 7L, AppTime.today().plusDays(10));
        assertThat(shop.getPlanStatus()).isEqualTo(PlanStatus.FREE);
    }

    @Test
    void shopClosedByTheAdminStaysClosed() {
        shop.setPlanStatus(PlanStatus.CLOSED);
        shop.setClosedReason(ClosedReason.ADMIN);
        service.updateExpiry(1L, 7L, AppTime.today().plusMonths(1));
        assertThat(shop.getPlanStatus()).isEqualTo(PlanStatus.CLOSED);
        assertThat(shop.getClosedReason()).isEqualTo(ClosedReason.ADMIN);
    }

    @Test
    void pastDayClosesAnOpenShopNow() {
        service.updateExpiry(1L, 7L, AppTime.today().minusDays(1));
        assertThat(shop.getPlanStatus()).isEqualTo(PlanStatus.CLOSED);
        assertThat(shop.getClosedReason()).isEqualTo(ClosedReason.EXPIRED);
    }

    @Test
    void rejectsADayMoreThanTenYearsAway() {
        assertThatThrownBy(() -> service.updateExpiry(1L, 7L, AppTime.today().plusYears(11)))
                .isInstanceOf(ApiException.class);
    }
}
