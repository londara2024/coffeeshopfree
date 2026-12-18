package com.morningbean.auth.controller;

import com.morningbean.auth.dto.AuthDtos;
import com.morningbean.auth.service.AdminAuthService;
import com.morningbean.auth.service.ShopAuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "2. Auth", description = "Login, registration and password reset. Returns the JWT used by the **Authorize** button.")
@RequestMapping("/api/auth")
public class AuthController {
    private final ShopAuthService shopAuth;
    private final AdminAuthService adminAuth;

    public AuthController(ShopAuthService shopAuth, AdminAuthService adminAuth) {
        this.shopAuth = shopAuth;
        this.adminAuth = adminAuth;
    }

    @Operation(summary = "Check if a shop slug is free", description = "Slug rules: `^[a-z0-9-]{3,40}$` and not a reserved word.")
    @GetMapping("/shop/slug-available")
    public AuthDtos.SlugAvailableResponse slugAvailable(@RequestParam @jakarta.validation.constraints.Size(max = 60) String slug) {
        return new AuthDtos.SlugAvailableResponse(shopAuth.slugAvailable(slug));
    }

    @Operation(summary = "Register a new shop", description = "Creates the shop on a 90-day free trial and returns a shop JWT.")
    @PostMapping("/shop/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthDtos.ShopAuthResponse register(@Valid @RequestBody AuthDtos.RegisterRequest req) {
        return shopAuth.register(req);
    }

    @Operation(summary = "Shop owner login", description = "Phone + password. Returns a shop JWT (valid 7 days).")
    @PostMapping("/shop/login")
    public AuthDtos.ShopAuthResponse login(@Valid @RequestBody AuthDtos.ShopLoginRequest req) {
        return shopAuth.login(req);
    }

    @Operation(summary = "Forgot password: send code", description = "Sends a 6-digit code to the shop's Telegram. Always returns 204, even for an unknown phone.")
    @PostMapping("/shop/forgot-password/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotRequest(@Valid @RequestBody AuthDtos.ForgotPasswordRequest req) {
        shopAuth.requestReset(req.phone());
    }

    @Operation(summary = "Forgot password: verify code", description = "Returns a short-lived `resetToken` (15 minutes).")
    @PostMapping("/shop/forgot-password/verify")
    public AuthDtos.ResetTokenResponse forgotVerify(@Valid @RequestBody AuthDtos.VerifyCodeRequest req) {
        return shopAuth.verifyCode(req);
    }

    @Operation(summary = "Forgot password: set new password", description = "Uses the `resetToken` from the verify step.")
    @PostMapping("/shop/forgot-password/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotReset(@Valid @RequestBody AuthDtos.ResetPasswordRequest req) {
        shopAuth.resetPassword(req);
    }

    @Operation(summary = "Admin login", description = "Email + password + 6-digit TOTP `code`. The code is ignored when 2FA is off for that admin. Returns an admin JWT (valid 12 hours).")
    @PostMapping("/admin/login")
    public AuthDtos.AdminAuthResponse adminLogin(@Valid @RequestBody AuthDtos.AdminLoginRequest req) {
        return adminAuth.login(req);
    }
}
