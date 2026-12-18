package com.morningbean.telegram.service;

import com.morningbean.telegram.event.OrderCreatedEvent;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.Shop;
import com.morningbean.shoporder.repository.OrderRepository;
import com.morningbean.shop.repository.ShopRepository;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends the new-order Telegram message after the order transaction commits, on a background thread,
 * so a Telegram failure or slowness never affects the customer's order.
 */
@Component
public class OrderNotificationListener {
    private static final Logger log = LoggerFactory.getLogger(OrderNotificationListener.class);

    private final OrderRepository orders;
    private final ShopRepository shops;
    private final ShopTelegramService shopTelegram;

    public OrderNotificationListener(OrderRepository orders, ShopRepository shops, ShopTelegramService shopTelegram) {
        this.orders = orders;
        this.shops = shops;
        this.shopTelegram = shopTelegram;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onOrderCreated(OrderCreatedEvent event) {
        try {
            CustomerOrder order = orders.findById(event.orderId()).orElse(null);
            if (order == null) return;
            Shop shop = shops.findById(order.getShopId()).orElse(null);
            if (shop == null) return;
            // Sent with the shop's own bot (or the platform fallback bot); logged when none is set up.
            Optional<String> messageId = shopTelegram.send(shop, TelegramMessages.newOrder(order, shop.getName()));
            messageId.ifPresent(order::setTelegramMessageId);
        } catch (Exception e) {
            log.warn("New-order notification for order {} failed: {}", event.orderId(), e.getMessage());
        }
    }
}
