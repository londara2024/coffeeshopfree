package com.morningbean.publicapi.service;

import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.Msg;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shoporder.dto.OrderDtos;
import com.morningbean.shoporder.repository.OrderRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Customer order history: POST /public/shops/{slug}/orders/lookup (phone and/or order number). */
class OrderHistoryTest {

    private ShopRepository shops;
    private OrderRepository orders;
    private DtoMapper mapper;
    private PublicService service;
    private Shop shop;

    @BeforeEach
    void setUp() {
        shops = mock(ShopRepository.class);
        orders = mock(OrderRepository.class);
        mapper = mock(DtoMapper.class);
        service = new PublicService(shops, mock(CategoryRepository.class), mock(ProductRepository.class),
                orders, mapper, mock(ApplicationEventPublisher.class));
        shop = new Shop();
        ReflectionTestUtils.setField(shop, "id", 7L);
        when(shops.findBySlugAndDeletedAtIsNull("morningbean")).thenReturn(Optional.of(shop));
    }

    @Test
    void returnsThePhonesOrdersWhenPhoneAndOrderNumberMatch() {
        CustomerOrder newer = new CustomerOrder();
        CustomerOrder older = new CustomerOrder();
        // separators are stripped, so "012 345-678" finds orders stored as 012345678
        when(orders.existsByShopIdAndOrderNoAndCustomerPhone(7L, 1016, "012345678")).thenReturn(true);
        when(orders.findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(7L, "012345678"))
                .thenReturn(List.of(newer, older));
        OrderDtos.PublicOrder a = mock(OrderDtos.PublicOrder.class);
        OrderDtos.PublicOrder b = mock(OrderDtos.PublicOrder.class);
        when(mapper.publicOrder(newer, shop)).thenReturn(a);
        when(mapper.publicOrder(older, shop)).thenReturn(b);

        var result = service.orderHistory("MorningBean", new OrderDtos.OrderLookupRequest("012 345-678", 1016));

        assertThat(result).containsExactly(a, b);
    }

    @Test
    void mismatchIs404WithOneMessageAndListsNothing() {
        when(orders.existsByShopIdAndOrderNoAndCustomerPhone(anyLong(), anyInt(), anyString())).thenReturn(false);

        assertThatThrownBy(() -> service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest("012345678", 9999)))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo(Msg.ORDER_LOOKUP_NO_MATCH);
                });
        verify(orders, never()).findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(anyLong(), anyString());
    }

    @Test
    void phoneOnlyListsThatPhonesOrders() {
        CustomerOrder o = new CustomerOrder();
        when(orders.findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(7L, "012345678")).thenReturn(List.of(o));
        OrderDtos.PublicOrder dto = mock(OrderDtos.PublicOrder.class);
        when(mapper.publicOrder(o, shop)).thenReturn(dto);

        assertThat(service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest("012 345 678", null))).containsExactly(dto);
        verify(orders, never()).existsByShopIdAndOrderNoAndCustomerPhone(anyLong(), anyInt(), anyString());
    }

    @Test
    void phoneWithNoOrdersIsAnEmptyList() {
        when(orders.findTop50ByShopIdAndCustomerPhoneOrderByCreatedAtDescIdDesc(7L, "099999999")).thenReturn(List.of());

        assertThat(service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest("099999999", null))).isEmpty();
    }

    @Test
    void orderNumberOnlyReturnsThatOrder() {
        CustomerOrder o = new CustomerOrder();
        when(orders.findByShopIdAndOrderNo(7L, 1016)).thenReturn(Optional.of(o));
        OrderDtos.PublicOrder dto = mock(OrderDtos.PublicOrder.class);
        when(mapper.publicOrder(o, shop)).thenReturn(dto);

        assertThat(service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest(null, 1016))).containsExactly(dto);
        assertThat(service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest("  ", 1016))).containsExactly(dto);
    }

    @Test
    void unknownOrderNumberIs404() {
        when(orders.findByShopIdAndOrderNo(7L, 5)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest(null, 5)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getMessage()).isEqualTo(Msg.ORDER_NOT_FOUND));
    }

    @Test
    void neitherPhoneNorOrderNumberIsAValidationError() {
        assertThatThrownBy(() -> service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest(" ", null)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getFields()).containsEntry("phone", Msg.ORDER_LOOKUP_REQUIRED));
    }

    @Test
    void invalidPhoneIsAValidationError() {
        assertThatThrownBy(() -> service.orderHistory("morningbean", new OrderDtos.OrderLookupRequest("12", 1016)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getFields()).containsKey("phone"));
        verify(orders, never()).existsByShopIdAndOrderNoAndCustomerPhone(anyLong(), anyInt(), anyString());
    }

    @Test
    void unknownShopIs404() {
        when(shops.findBySlugAndDeletedAtIsNull(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.orderHistory("nope", new OrderDtos.OrderLookupRequest("012345678", 1016)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getMessage()).isEqualTo(Msg.SHOP_NOT_FOUND));
    }
}
