package com.morningbean.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "order_item_addons")
public class OrderItemAddon {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_item_id", nullable = false)
    private OrderItem orderItem;

    @Column(name = "addon_id")
    private Long addonId;

    @Column(name = "addon_name", nullable = false, length = 100)
    private String addonName;

    @Column(name = "price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal priceUsd = BigDecimal.ZERO;

    @Column(name = "price_khr", nullable = false)
    private int priceKhr;

    public OrderItemAddon() {}

    public OrderItemAddon(Long addonId, String addonName, BigDecimal priceUsd, int priceKhr) {
        this.addonId = addonId;
        this.addonName = addonName;
        this.priceUsd = priceUsd;
        this.priceKhr = priceKhr;
    }

    public Long getId() { return id; }
    public OrderItem getOrderItem() { return orderItem; }
    public void setOrderItem(OrderItem orderItem) { this.orderItem = orderItem; }
    public Long getAddonId() { return addonId; }
    public String getAddonName() { return addonName; }
    public BigDecimal getPriceUsd() { return priceUsd; }
    public int getPriceKhr() { return priceKhr; }
}
