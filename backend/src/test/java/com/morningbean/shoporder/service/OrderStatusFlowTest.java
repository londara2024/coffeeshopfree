package com.morningbean.shoporder.service;

import static com.morningbean.domain.OrderStatus.CANCELLED;
import static com.morningbean.domain.OrderStatus.COMPLETED;
import static com.morningbean.domain.OrderStatus.NEW;
import static com.morningbean.domain.OrderStatus.PREPARING;
import static org.assertj.core.api.Assertions.assertThat;

import com.morningbean.domain.OrderStatus;
import org.junit.jupiter.api.Test;

class OrderStatusFlowTest {

    @Test
    void forwardMovesAreAllowed() {
        assertThat(ShopOrderService.canMove(NEW, PREPARING)).isTrue();
        assertThat(ShopOrderService.canMove(NEW, COMPLETED)).isTrue();
        assertThat(ShopOrderService.canMove(NEW, CANCELLED)).isTrue();
        assertThat(ShopOrderService.canMove(PREPARING, COMPLETED)).isTrue();
        assertThat(ShopOrderService.canMove(PREPARING, CANCELLED)).isTrue();
    }

    @Test
    void finishedOrdersAreFinal() {
        for (OrderStatus to : OrderStatus.values()) {
            if (to != COMPLETED) assertThat(ShopOrderService.canMove(COMPLETED, to)).isFalse();
            if (to != CANCELLED) assertThat(ShopOrderService.canMove(CANCELLED, to)).isFalse();
        }
        assertThat(ShopOrderService.canMove(PREPARING, NEW)).isFalse();
    }
}
