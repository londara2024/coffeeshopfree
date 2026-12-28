package com.morningbean.seed;

import com.morningbean.domain.Category;
import com.morningbean.domain.Product;
import com.morningbean.domain.ProductAddon;
import com.morningbean.domain.ProductSize;
import com.morningbean.domain.Size;
import com.morningbean.shopmenu.repository.CategoryRepository;
import com.morningbean.shopmenu.repository.ProductRepository;
import java.math.BigDecimal;
import java.util.List;

/**
 * The Morning Bean demo menu (categories, products, sizes, add-ons). Shared by DevSeeder (full dev
 * data) and DemoShopSeeder (only the demo shop, for production), so both show the same menu.
 */
final class DemoMenu {
    static final String NAME = "Morning Bean";
    static final String SLUG = "morningbean";

    /** The products, for DevSeeder's demo orders. */
    record Items(Product latte, Product americano, Product milkCoffee, Product greenTea, Product bubbleTea,
                 Product cappuccino, Product croissant) {}

    private DemoMenu() {}

    static Items create(long shopId, CategoryRepository categories, ProductRepository products) {
        Category coffee = category(categories, shopId, "កាហ្វេ", 1);
        Category tea = category(categories, shopId, "តែ", 2);
        category(categories, shopId, "ទឹកផ្លែឈើ", 3);
        Category bakery = category(categories, shopId, "នំ", 4);

        Product latte = product(shopId, coffee, "ឡាតេទឹកកក", "កាហ្វេអេស្ប្រេសូ ជាមួយទឹកដោះគោស្រស់ និងទឹកកក", true, 1);
        latte.addSize(new ProductSize(Size.S, usd("1.25"), 5000, false));
        latte.addSize(new ProductSize(Size.M, usd("1.50"), 6000, true));
        latte.addSize(new ProductSize(Size.L, usd("2.00"), 8000, false));
        latte.addAddon(new ProductAddon("គុជ", usd("0"), 0, 1));
        latte.addAddon(new ProductAddon("ក្រែមឈីស", usd("0"), 0, 2));
        products.save(latte);

        Product americano = single(shopId, coffee, "អាមេរិកាណូ", "1.25", 5000, true, 2);
        Product milkCoffee = single(shopId, coffee, "កាហ្វេទឹកដោះគោ", "1.00", 4000, true, 3);
        Product greenTea = single(shopId, tea, "តែបៃតងទឹកដោះគោ", "1.75", 7000, true, 4);
        Product bubbleTea = single(shopId, tea, "តែគុជ", "2.00", 8000, true, 5);
        bubbleTea.setOutOfStock(true);
        bubbleTea.setVisible(false);
        Product cappuccino = single(shopId, coffee, "កាពូឈីណូក្តៅ", "1.50", 6000, true, 6);
        Product croissant = single(shopId, bakery, "នំក្រូសង់", "1.75", 7000, false, 7);
        products.saveAll(List.of(americano, milkCoffee, greenTea, bubbleTea, cappuccino, croissant));
        products.flush();
        return new Items(latte, americano, milkCoffee, greenTea, bubbleTea, cappuccino, croissant);
    }

    static BigDecimal usd(String v) {
        return new BigDecimal(v).setScale(2);
    }

    static Category category(CategoryRepository categories, long shopId, String name, int sort) {
        Category c = new Category();
        c.setShopId(shopId);
        c.setName(name);
        c.setSortOrder(sort);
        return categories.save(c);
    }

    static Product product(long shopId, Category c, String name, String description, boolean sugar, int sort) {
        Product p = new Product();
        p.setShopId(shopId);
        p.setCategoryId(c.getId());
        p.setName(name);
        p.setDescription(description);
        p.setImageUrl(null);
        p.setHasSugarLevel(sugar);
        p.setVisible(true);
        p.setOutOfStock(false);
        p.setSortOrder(sort);
        return p;
    }

    static Product single(long shopId, Category c, String name, String priceUsd, int priceKhr, boolean sugar, int sort) {
        Product p = product(shopId, c, name, null, sugar, sort);
        p.addSize(new ProductSize(Size.ONE, usd(priceUsd), priceKhr, true));
        return p;
    }
}
