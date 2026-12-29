package com.morningbean.shop.controller;

import com.morningbean.domain.PaymentQrType;
import com.morningbean.shop.dto.ShopDtos;
import com.morningbean.shop.service.ShopProfileService;
import com.morningbean.shop.service.SubscriptionService;
import com.morningbean.auth.dto.AuthDtos;
import com.morningbean.auth.service.ShopAuthService;
import com.morningbean.security.CurrentUser;
import com.morningbean.shoporder.service.ShopOrderService;
import com.morningbean.telegram.service.ShopTelegramService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Shop owner profile, settings, uploads, Telegram, dashboard and subscription. */
@RestController
@Tag(name = "3. Shop – profile, settings & subscription", description = "Shop-owner account. Needs a **shop** token.")
@RequestMapping("/api/shop")
public class ShopController {
    private final ShopProfileService profile;
    private final ShopOrderService orders;
    private final SubscriptionService subscription;
    private final ShopTelegramService telegram;
    private final ShopAuthService shopAuth;

    public ShopController(ShopProfileService profile, ShopOrderService orders, SubscriptionService subscription,
                          ShopTelegramService telegram, ShopAuthService shopAuth) {
        this.shopAuth = shopAuth;
        this.profile = profile;
        this.orders = orders;
        this.subscription = subscription;
        this.telegram = telegram;
    }

    @Operation(summary = "Get my shop profile")
    @GetMapping("/me")
    public ShopDtos.ShopProfile me() {
        return profile.me(CurrentUser.shopId());
    }

    @Operation(summary = "Change password",
            description = "Needs the current password. Logs out every other device and returns a new token for this one. "
                    + "5 wrong current passwords lock the action for 15 minutes.")
    @PutMapping("/me/password")
    public AuthDtos.TokenResponse changePassword(@Valid @RequestBody AuthDtos.ChangePasswordRequest req) {
        return shopAuth.changePassword(CurrentUser.shopId(), req);
    }

    @Operation(summary = "Log out on all devices", description = "Every token of this shop stops working, including this one.")
    @PostMapping("/me/logout-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logoutAll() {
        shopAuth.logoutAll(CurrentUser.shopId());
    }

    @Operation(summary = "Update shop info and settings", description = "Name, phone, sound on/off, payment QR type.")
    @PutMapping("/me")
    public ShopDtos.ShopProfile update(@Valid @RequestBody ShopDtos.UpdateShopRequest req) {
        return profile.update(CurrentUser.shopId(), req);
    }

    @Operation(summary = "Upload shop logo", description = "Multipart field `file`: JPG or PNG, at most 2 MB.")
    @PostMapping(path = "/me/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ShopDtos.ShopProfile logo(@RequestParam("file") MultipartFile file) {
        return profile.uploadLogo(CurrentUser.shopId(), file);
    }

    @Operation(summary = "Upload customer payment QR (KHQR or ABA)", description = "Multipart field `file`: JPG or PNG, at most 2 MB. `type` = KHQR (default) or ABA: each has its own image; paymentQrType (PUT /me) says which one customers see.")
    @PostMapping(path = "/me/payment-qr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ShopDtos.ShopProfile paymentQr(@RequestParam("file") MultipartFile file,
                                          @RequestParam(value = "type", defaultValue = "KHQR") PaymentQrType type) {
        return profile.uploadPaymentQr(CurrentUser.shopId(), type, file);
    }

    @Operation(summary = "Upload an image", description = "Multipart field `file`: JPG or PNG, at most 2 MB. Returns its URL (for example a product photo).")
    @PostMapping(path = "/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ShopDtos.UrlResponse upload(@RequestParam("file") MultipartFile file) {
        profile.requireShop(CurrentUser.shopId());
        return profile.upload(file);
    }

    // ---------- Telegram: each shop connects its OWN bot ----------

    @Operation(summary = "Telegram status", description = "Own bot (username + masked token), whether the owner's chat is linked, and whether a platform fallback bot exists. The token itself is never returned.")
    @GetMapping("/telegram")
    public ShopDtos.TelegramSettings telegram() {
        return telegram.settings(CurrentUser.shopId());
    }

    @Operation(summary = "Connect my own Telegram bot",
            description = "Paste the token from @BotFather. It is checked with Telegram (`getMe`), the bot username is read automatically, "
                    + "and the token is stored encrypted. Changing the bot un-links the chat (press Start again). "
                    + "400 bad token · 409 bot already used by another shop · 502 Telegram unreachable.")
    @PutMapping("/telegram/bot")
    public ShopDtos.TelegramSettings saveTelegramBot(@Valid @RequestBody ShopDtos.SaveTelegramBotRequest req) {
        return telegram.saveBot(CurrentUser.shopId(), req.botToken());
    }

    @Operation(summary = "Remove my Telegram bot", description = "Deletes the saved token and un-links the chat.")
    @DeleteMapping("/telegram/bot")
    public ShopDtos.TelegramSettings removeTelegramBot() {
        return telegram.removeBot(CurrentUser.shopId());
    }

    @Operation(summary = "Get a Telegram link URL", description = "Returns `https://t.me/<bot>?start=<one-time token>` for the shop's bot. Open it and press Start, then call `/telegram/link/verify`. 400 when no bot is set.")
    @PostMapping("/telegram/link")
    public ShopDtos.UrlResponse telegramLink() {
        return telegram.createLink(CurrentUser.shopId());
    }

    @Operation(summary = "Check that Start was pressed", description = "Reads the shop bot's messages (`getUpdates`, no webhook needed) and saves the owner's chat. 400 `TELEGRAM_START_NOT_FOUND` if Start wasn't pressed yet.")
    @PostMapping("/telegram/link/verify")
    public ShopDtos.TelegramSettings telegramVerify() {
        return telegram.verifyLink(CurrentUser.shopId());
    }

    @Operation(summary = "Send a Telegram test message", description = "400 when Telegram isn't linked · 502 when Telegram refused the message.")
    @PostMapping("/telegram/test")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void telegramTest() {
        telegram.sendTest(CurrentUser.shopId());
    }

    @Operation(summary = "Dashboard numbers", description = "Today's and this month's sales, top 5 products this month, active order count.")
    @GetMapping("/dashboard")
    public ShopDtos.Dashboard dashboard() {
        return orders.dashboard(CurrentUser.shopId());
    }

    @Operation(summary = "Subscription status", description = "Trial/paid status, days left, platform KHQR payload and payment history.")
    @GetMapping("/subscription")
    public ShopDtos.Subscription subscription() {
        return subscription.get(CurrentUser.shopId());
    }

    @Operation(summary = "Submit a $1 payment for review", description = "After paying the platform KHQR, send the bank reference number. The payment stays PENDING until an admin approves it.")
    @PostMapping("/subscription/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public ShopDtos.SubscriptionPaymentDto createPayment(@Valid @RequestBody ShopDtos.CreatePaymentRequest req) {
        return subscription.createPayment(CurrentUser.shopId(), req);
    }
}
