package com.morningbean.auth.service;

import com.morningbean.auth.dto.AuthDtos;
import com.morningbean.config.AppProperties;
import com.morningbean.security.LoginGuard;
import com.morningbean.security.RateLimiter;
import com.morningbean.common.ApiException;
import com.morningbean.common.DtoMapper;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.PasswordResetOtp;
import com.morningbean.domain.PlanStatus;
import com.morningbean.domain.Shop;
import com.morningbean.auth.repository.PasswordResetOtpRepository;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.security.JwtService;
import com.morningbean.security.Role;
import com.morningbean.shop.service.SettingsService;
import com.morningbean.telegram.service.TelegramMessages;
import com.morningbean.telegram.service.ShopTelegramService;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Shop owner register / login / forgot-password (Telegram OTP). */
@Service
public class ShopAuthService {
    private static final Logger log = LoggerFactory.getLogger(ShopAuthService.class);
    public static final Duration OTP_TTL = Duration.ofMinutes(10);
    public static final int OTP_MAX_ATTEMPTS = 5;
    /** At most this many reset codes per phone per {@link #RESET_CODE_WINDOW} (stops Telegram spam / code farming). */
    public static final int RESET_CODES_PER_WINDOW = 3;
    public static final Duration RESET_CODE_WINDOW = Duration.ofMinutes(15);

    private final ShopRepository shops;
    private final PasswordResetOtpRepository otps;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final DtoMapper mapper;
    private final SettingsService settings;
    private final ShopTelegramService shopTelegram;
    private final LoginGuard loginGuard;
    private final RateLimiter rateLimiter;
    private final AppProperties props;
    /** Compared against when the phone is unknown, so both cases take the same BCrypt time. */
    private final String dummyHash;

    public ShopAuthService(ShopRepository shops, PasswordResetOtpRepository otps, PasswordEncoder encoder,
                           JwtService jwt, DtoMapper mapper, SettingsService settings, ShopTelegramService shopTelegram,
                           LoginGuard loginGuard, RateLimiter rateLimiter, AppProperties props) {
        this.loginGuard = loginGuard;
        this.rateLimiter = rateLimiter;
        this.props = props;
        this.dummyHash = encoder.encode("timing-equaliser-" + System.nanoTime());
        this.shops = shops;
        this.otps = otps;
        this.encoder = encoder;
        this.jwt = jwt;
        this.mapper = mapper;
        this.settings = settings;
        this.shopTelegram = shopTelegram;
    }

    @Transactional(readOnly = true)
    public boolean slugAvailable(String rawSlug) {
        String slug = InputRules.normalizeSlug(rawSlug);
        return InputRules.slugError(slug) == null && !shops.existsBySlug(slug);
    }

    @Transactional
    public AuthDtos.ShopAuthResponse register(AuthDtos.RegisterRequest req) {
        String slug = InputRules.normalizeSlug(req.slug());
        String phone = InputRules.normalizePhone(req.phone());
        Map<String, String> errors = new LinkedHashMap<>();
        String slugError = InputRules.slugError(slug);
        if (slugError != null) errors.put("slug", slugError);
        if (!InputRules.isValidPhone(phone)) errors.put("phone", Msg.PHONE_INVALID);
        if (!InputRules.isValidPassword(req.password())) errors.put("password", Msg.PASSWORD_SHORT);
        if (!errors.isEmpty()) throw ApiException.validation(errors);

        if (shops.existsBySlug(slug)) throw ApiException.conflict("slug", Msg.SLUG_TAKEN);
        if (shops.existsByPhone(phone)) throw ApiException.conflict("phone", Msg.PHONE_TAKEN);

        Instant now = Instant.now();
        Instant trialEnd = now.plus(settings.trialDays(), ChronoUnit.DAYS);
        Shop shop = new Shop();
        shop.setName(req.name().trim());
        shop.setSlug(slug);
        shop.setPhone(phone);
        shop.setPasswordHash(encoder.encode(req.password()));
        shop.setPlanStatus(PlanStatus.FREE);
        shop.setTrialEndsAt(trialEnd);
        shop.setExpiresAt(trialEnd);
        shop.setLastLoginAt(now);
        try {
            shops.saveAndFlush(shop);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict(Msg.CONFLICT);
        }
        return new AuthDtos.ShopAuthResponse(jwt.issueAccessToken(shop.getId(), Role.SHOP, shop.getTokenVersion()), mapper.shopProfile(shop));
    }

    @Transactional
    public AuthDtos.ShopAuthResponse login(AuthDtos.ShopLoginRequest req) {
        String phone = InputRules.normalizePhone(req.phone());
        String account = "shop:" + phone;
        loginGuard.checkNotLocked(account);
        Optional<Shop> found = shops.findByPhoneAndDeletedAtIsNull(phone);
        // always run BCrypt once, so an unknown phone answers as slowly as a wrong password
        String password = InputRules.fitsBcrypt(req.password()) ? req.password() : "";
        boolean ok = encoder.matches(password, found.map(Shop::getPasswordHash).orElse(dummyHash))
                && found.isPresent() && !password.isEmpty();
        if (!ok) {
            loginGuard.onFailure(account);
            throw ApiException.invalidCredentials(Msg.SHOP_INVALID_CREDENTIALS);
        }
        loginGuard.onSuccess(account);
        Shop shop = found.get();
        shop.setLastLoginAt(Instant.now());
        return new AuthDtos.ShopAuthResponse(jwt.issueAccessToken(shop.getId(), Role.SHOP, shop.getTokenVersion()), mapper.shopProfile(shop));
    }

    /** Always succeeds (no account enumeration). */
    @Transactional
    public void requestReset(String rawPhone) {
        String phone = InputRules.normalizePhone(rawPhone);
        if (rateLimiter.hit("reset-phone:" + phone, RESET_CODES_PER_WINDOW, RESET_CODE_WINDOW) > 0) {
            // still 204 for the caller (no account enumeration); just don't send another code
            log.warn("Too many password-reset requests for phone {}; ignored", phone);
            return;
        }
        Optional<Shop> found = shops.findByPhoneAndDeletedAtIsNull(phone);
        if (found.isEmpty()) {
            log.info("Password reset requested for unknown phone {}", phone);
            return;
        }
        Shop shop = found.get();
        // invalidate older unused codes
        otps.findFirstByShopIdAndUsedAtIsNullOrderByCreatedAtDescIdDesc(shop.getId())
                .ifPresent(o -> o.setUsedAt(Instant.now()));

        String code = InputRules.randomOtp();
        PasswordResetOtp otp = new PasswordResetOtp();
        otp.setShopId(shop.getId());
        otp.setCodeHash(encoder.encode(code));
        otp.setExpiresAt(Instant.now().plus(OTP_TTL));
        otps.save(otp);

        if (shopTelegram.botFor(shop.getId()).isEmpty()) {
            if (props.isProduction()) {
                // never write a usable code into production logs
                log.warn("Password reset requested for shop {} but no Telegram bot is connected", shop.getSlug());
            } else {
                // Dev convenience only: no bot at all (neither the shop's own nor the platform bot).
                log.info("[telegram not configured] password reset code for shop {} (phone {}): {}", shop.getSlug(), phone, code);
            }
        } else if (!shop.isTelegramLinked()) {
            log.warn("Password reset requested for shop {} but Telegram is not linked", shop.getSlug());
        } else {
            shopTelegram.send(shop, TelegramMessages.passwordResetCode(code));
        }
    }

    /** Wrong codes count as attempts even though the call fails, hence no rollback for ApiException. */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthDtos.ResetTokenResponse verifyCode(AuthDtos.VerifyCodeRequest req) {
        String phone = InputRules.normalizePhone(req.phone());
        String code = req.code().replaceAll("\\s", "");
        Shop shop = shops.findByPhoneAndDeletedAtIsNull(phone)
                .orElseThrow(() -> ApiException.invalidCode(Msg.INVALID_CODE));
        PasswordResetOtp otp = otps.findFirstByShopIdAndUsedAtIsNullOrderByCreatedAtDescIdDesc(shop.getId())
                .orElseThrow(() -> ApiException.invalidCode(Msg.INVALID_CODE));
        Instant now = Instant.now();
        if (otp.getExpiresAt().isBefore(now) || otp.getAttempts() >= OTP_MAX_ATTEMPTS) {
            throw ApiException.invalidCode(Msg.INVALID_CODE);
        }
        if (!code.matches("\\d{6}") || !encoder.matches(code, otp.getCodeHash())) {
            otp.setAttempts(otp.getAttempts() + 1);
            throw ApiException.invalidCode(Msg.INVALID_CODE);
        }
        otp.setVerifiedAt(now);
        return new AuthDtos.ResetTokenResponse(jwt.issueResetToken(shop.getId(), otp.getId()));
    }

    @Transactional
    public void resetPassword(AuthDtos.ResetPasswordRequest req) {
        if (!InputRules.isValidPassword(req.newPassword())) {
            throw ApiException.validation("newPassword", Msg.PASSWORD_SHORT);
        }
        JwtService.ResetClaims claims = jwt.parseResetToken(req.resetToken())
                .orElseThrow(() -> ApiException.invalidCode(Msg.INVALID_RESET_TOKEN));
        PasswordResetOtp otp = otps.findByIdAndShopId(claims.otpId(), claims.shopId())
                .filter(o -> o.getVerifiedAt() != null && o.getUsedAt() == null)
                .orElseThrow(() -> ApiException.invalidCode(Msg.INVALID_RESET_TOKEN));
        Shop shop = shops.findByIdAndDeletedAtIsNull(claims.shopId())
                .orElseThrow(() -> ApiException.invalidCode(Msg.INVALID_RESET_TOKEN));
        otp.setUsedAt(Instant.now());
        shop.setPasswordHash(encoder.encode(req.newPassword()));
        shop.bumpTokenVersion(); // whoever had the account is logged out everywhere
        loginGuard.onSuccess("shop:" + shop.getPhone());
    }

    /** Change password while logged in. Logs out every other device; returns a fresh token for this one. */
    @Transactional
    public AuthDtos.TokenResponse changePassword(long shopId, AuthDtos.ChangePasswordRequest req) {
        Shop shop = shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(ApiException::unauthorized);
        String account = "shop-pw:" + shopId; // a stolen token can't be used to guess the password
        loginGuard.checkNotLocked(account);
        if (!InputRules.fitsBcrypt(req.currentPassword()) || !encoder.matches(req.currentPassword(), shop.getPasswordHash())) {
            loginGuard.onFailure(account);
            throw ApiException.validation("currentPassword", Msg.CURRENT_PASSWORD_WRONG);
        }
        loginGuard.onSuccess(account);
        if (!InputRules.isValidPassword(req.newPassword())) throw ApiException.validation("newPassword", Msg.PASSWORD_SHORT);
        if (encoder.matches(req.newPassword(), shop.getPasswordHash())) throw ApiException.validation("newPassword", Msg.PASSWORD_SAME);
        shop.setPasswordHash(encoder.encode(req.newPassword()));
        shop.bumpTokenVersion();
        shops.saveAndFlush(shop);
        return new AuthDtos.TokenResponse(jwt.issueAccessToken(shop.getId(), Role.SHOP, shop.getTokenVersion()));
    }

    /** Log out on all devices (including this one). */
    @Transactional
    public void logoutAll(long shopId) {
        shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(ApiException::unauthorized).bumpTokenVersion();
    }
}
