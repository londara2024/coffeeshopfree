package com.morningbean.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Only the Morning Bean demo shop and its menu (slug morningbean), for the home page's
 * "demo menu" button in production, where the full demo seed is off. See DemoShopSeeder.
 *
 * @param enabled  DEMO_SHOP_ENABLED
 * @param phone    DEMO_SHOP_PHONE: the shop owner's login phone
 * @param password DEMO_SHOP_PASSWORD: the shop owner's password; empty = nobody can log in as the demo shop
 */
@ConfigurationProperties(prefix = "app.demo-shop")
public record DemoShopProperties(
        @DefaultValue("false") boolean enabled,
        @DefaultValue("012345678") String phone,
        @DefaultValue("") String password) {}
