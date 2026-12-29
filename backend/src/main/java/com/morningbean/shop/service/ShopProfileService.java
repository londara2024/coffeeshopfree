package com.morningbean.shop.service;

import com.morningbean.shop.dto.ShopDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.PaymentQrType;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Profile, settings, uploads and Telegram linking for the authenticated shop. */
@Service
public class ShopProfileService {
    private final ShopRepository shops;
    private final DtoMapper mapper;
    private final UploadService uploads;

    public ShopProfileService(ShopRepository shops, DtoMapper mapper, UploadService uploads) {
        this.shops = shops;
        this.mapper = mapper;
        this.uploads = uploads;
    }

    /** Loads the tenant; a deleted shop's token is treated as unauthenticated. */
    public Shop requireShop(long shopId) {
        return shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(ApiException::unauthorized);
    }

    @Transactional(readOnly = true)
    public ShopDtos.ShopProfile me(long shopId) {
        return mapper.shopProfile(requireShop(shopId));
    }

    @Transactional
    public ShopDtos.ShopProfile update(long shopId, ShopDtos.UpdateShopRequest req) {
        Shop shop = requireShop(shopId);
        String phone = InputRules.normalizePhone(req.phone());
        if (!InputRules.isValidPhone(phone)) throw ApiException.validation("phone", Msg.PHONE_INVALID);
        if (shops.existsByPhoneAndIdNot(phone, shopId)) throw ApiException.conflict("phone", Msg.PHONE_TAKEN);
        shop.setName(req.name().trim());
        shop.setPhone(phone);
        if (req.soundEnabled() != null) shop.setSoundEnabled(req.soundEnabled());
        shop.setPaymentQrType(req.paymentQrType());
        shops.saveAndFlush(shop);
        return mapper.shopProfile(shop);
    }

    @Transactional
    public ShopDtos.ShopProfile uploadLogo(long shopId, MultipartFile file) {
        Shop shop = requireShop(shopId);
        shop.setLogoUrl(uploads.storeImage(file));
        return mapper.shopProfile(shop);
    }

    @Transactional
    public ShopDtos.ShopProfile uploadPaymentQr(long shopId, PaymentQrType type, MultipartFile file) {
        Shop shop = requireShop(shopId);
        String url = uploads.storeImage(file);
        if (type == PaymentQrType.ABA) shop.setPaymentQrAbaUrl(url);
        else shop.setPaymentQrUrl(url);
        return mapper.shopProfile(shop);
    }

    public ShopDtos.UrlResponse upload(MultipartFile file) {
        return new ShopDtos.UrlResponse(uploads.storeImage(file));
    }
}
