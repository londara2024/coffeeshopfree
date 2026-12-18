package com.morningbean.domain;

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
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "product_sizes")
public class ProductSize {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Enumerated(EnumType.STRING)
    @Column(name = "size", nullable = false, length = 3)
    private Size size;

    @Column(name = "price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal priceUsd;

    @Column(name = "price_khr", nullable = false)
    private int priceKhr;

    @Column(name = "is_default", nullable = false)
    private boolean defaultSize;

    public ProductSize() {}

    public ProductSize(Size size, BigDecimal priceUsd, int priceKhr, boolean defaultSize) {
        this.size = size;
        this.priceUsd = priceUsd;
        this.priceKhr = priceKhr;
        this.defaultSize = defaultSize;
    }

    public Long getId() { return id; }
    public Product getProduct() { return product; }
    public void setProduct(Product product) { this.product = product; }
    public Size getSize() { return size; }
    public void setSize(Size size) { this.size = size; }
    public BigDecimal getPriceUsd() { return priceUsd; }
    public void setPriceUsd(BigDecimal priceUsd) { this.priceUsd = priceUsd; }
    public int getPriceKhr() { return priceKhr; }
    public void setPriceKhr(int priceKhr) { this.priceKhr = priceKhr; }
    public boolean isDefaultSize() { return defaultSize; }
    public void setDefaultSize(boolean defaultSize) { this.defaultSize = defaultSize; }
}
