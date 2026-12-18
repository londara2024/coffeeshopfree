package com.morningbean.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "order_items")
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private CustomerOrder order;

    @Column(name = "product_id")
    private Long productId;

    @Column(name = "product_name", nullable = false, length = 150)
    private String productName;

    @Enumerated(EnumType.STRING)
    @Column(name = "size", nullable = false, length = 3)
    private Size size;

    @Column(name = "sugar_level")
    private Integer sugarLevel;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    @Column(name = "unit_price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPriceUsd;

    @Column(name = "unit_price_khr", nullable = false)
    private int unitPriceKhr;

    @Column(name = "line_total_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal lineTotalUsd;

    @Column(name = "line_total_khr", nullable = false)
    private int lineTotalKhr;

    @Column(name = "note", length = 255)
    private String note;

    @OneToMany(mappedBy = "orderItem", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<OrderItemAddon> addons = new ArrayList<>();

    public void addAddon(OrderItemAddon addon) {
        addon.setOrderItem(this);
        addons.add(addon);
    }

    public Long getId() { return id; }
    public CustomerOrder getOrder() { return order; }
    public void setOrder(CustomerOrder order) { this.order = order; }
    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }
    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }
    public Size getSize() { return size; }
    public void setSize(Size size) { this.size = size; }
    public Integer getSugarLevel() { return sugarLevel; }
    public void setSugarLevel(Integer sugarLevel) { this.sugarLevel = sugarLevel; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public BigDecimal getUnitPriceUsd() { return unitPriceUsd; }
    public void setUnitPriceUsd(BigDecimal unitPriceUsd) { this.unitPriceUsd = unitPriceUsd; }
    public int getUnitPriceKhr() { return unitPriceKhr; }
    public void setUnitPriceKhr(int unitPriceKhr) { this.unitPriceKhr = unitPriceKhr; }
    public BigDecimal getLineTotalUsd() { return lineTotalUsd; }
    public void setLineTotalUsd(BigDecimal lineTotalUsd) { this.lineTotalUsd = lineTotalUsd; }
    public int getLineTotalKhr() { return lineTotalKhr; }
    public void setLineTotalKhr(int lineTotalKhr) { this.lineTotalKhr = lineTotalKhr; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public List<OrderItemAddon> getAddons() { return addons; }
}
