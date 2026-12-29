package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.domain.AdminActivityLog;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.shop.repository.SubscriptionPaymentRepository;
import com.morningbean.shop.service.UploadService;
import com.morningbean.shopmenu.repository.ProductRepository;
import com.morningbean.shoporder.repository.OrderRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Permanently deletes a shop and everything that belongs to it. The database removes the related rows
 * (categories, products with sizes and add-ons, orders with items, subscription payments, Telegram bot,
 * reset codes) through ON DELETE CASCADE; uploaded images (logo, payment QR, product photos) are
 * deleted from disk after the commit. The admin activity log keeps a record of the deletion.
 */
@Service
public class AdminShopDeleteService {
    private final ShopRepository shops;
    private final OrderRepository orders;
    private final ProductRepository products;
    private final SubscriptionPaymentRepository payments;
    private final AdminActivityLogRepository logs;
    private final UploadService uploads;

    public AdminShopDeleteService(ShopRepository shops, OrderRepository orders, ProductRepository products,
                                  SubscriptionPaymentRepository payments, AdminActivityLogRepository logs,
                                  UploadService uploads) {
        this.shops = shops;
        this.orders = orders;
        this.products = products;
        this.payments = payments;
        this.logs = logs;
        this.uploads = uploads;
    }

    /** @param confirmSlug must equal the shop's slug, so a wrong id or a stray call can't delete a shop */
    @Transactional
    public AdminDtos.DeletedShop delete(long adminId, long shopId, String confirmSlug) {
        Shop shop = shops.lockById(shopId).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
        if (confirmSlug == null || !confirmSlug.trim().equalsIgnoreCase(shop.getSlug())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DELETE_CONFIRM_MISMATCH", Msg.SHOP_DELETE_CONFIRM);
        }

        long orderCount = orders.countByShopId(shopId);
        long productCount = products.countByShopIdAndDeletedAtIsNull(shopId);
        long paymentCount = payments.findByShopIdOrderByCreatedAtDescIdDesc(shopId).size();
        List<String> files = new ArrayList<>(products.findImageUrlsByShop(shopId));
        if (shop.getLogoUrl() != null) files.add(shop.getLogoUrl());
        if (shop.getPaymentQrUrl() != null) files.add(shop.getPaymentQrUrl());
        if (shop.getPaymentQrAbaUrl() != null) files.add(shop.getPaymentQrAbaUrl());

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("name", shop.getName());
        detail.put("slug", shop.getSlug());
        detail.put("phone", shop.getPhone());
        detail.put("orders", orderCount);
        detail.put("products", productCount);
        detail.put("payments", paymentCount);
        logs.save(new AdminActivityLog(adminId, "shop.delete", "shop", shopId, detail));

        shops.delete(shop);
        shops.flush();

        // remove the files only once the rows are really gone
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    files.forEach(uploads::deleteStored);
                }
            });
        } else {
            files.forEach(uploads::deleteStored);
        }
        return new AdminDtos.DeletedShop(shopId, shop.getName(), shop.getSlug(), orderCount, productCount, paymentCount);
    }
}
