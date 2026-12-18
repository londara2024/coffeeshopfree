package com.morningbean.auth.service;

import com.morningbean.auth.dto.AuthDtos;
import com.morningbean.common.ApiException;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.domain.Admin;
import com.morningbean.admin.repository.AdminRepository;
import com.morningbean.security.JwtService;
import com.morningbean.security.LoginGuard;
import com.morningbean.security.Role;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admin email + password + TOTP login. */
@Service
public class AdminAuthService {
    private final AdminRepository admins;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    private final LoginGuard loginGuard;
    private final String dummyHash;

    public AdminAuthService(AdminRepository admins, PasswordEncoder encoder, JwtService jwt, LoginGuard loginGuard) {
        this.loginGuard = loginGuard;
        this.dummyHash = encoder.encode("timing-equaliser-" + System.nanoTime());
        this.admins = admins;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public AuthDtos.AdminAuthResponse login(AuthDtos.AdminLoginRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        String account = "admin:" + email;
        loginGuard.checkNotLocked(account);
        Optional<Admin> found = admins.findByEmailIgnoreCase(email);
        // always run BCrypt once, so an unknown email answers as slowly as a wrong password
        String password = InputRules.fitsBcrypt(req.password()) ? req.password() : "";
        boolean ok = encoder.matches(password, found.map(Admin::getPasswordHash).orElse(dummyHash))
                && found.isPresent() && !password.isEmpty();
        if (!ok) {
            loginGuard.onFailure(account);
            throw ApiException.invalidCredentials(Msg.ADMIN_INVALID_CREDENTIALS);
        }
        Admin admin = found.get();
        if (admin.isTwoFactorEnabled()
                && !Totp.verify(admin.getTwoFactorSecret(), req.code(), Instant.now().getEpochSecond())) {
            loginGuard.onFailure(account); // a wrong 2FA code counts as a failed attempt too
            throw ApiException.invalidCode(Msg.INVALID_CODE);
        }
        loginGuard.onSuccess(account);
        admin.setLastLoginAt(Instant.now());
        return new AuthDtos.AdminAuthResponse(jwt.issueAccessToken(admin.getId(), Role.ADMIN, admin.getTokenVersion()), toDto(admin));
    }

    /** Change password while logged in. Logs out every other device; returns a fresh token for this one. */
    @Transactional
    public AuthDtos.TokenResponse changePassword(long adminId, AuthDtos.ChangePasswordRequest req) {
        Admin admin = admins.findById(adminId).orElseThrow(ApiException::unauthorized);
        String account = "admin-pw:" + adminId;
        loginGuard.checkNotLocked(account);
        if (!InputRules.fitsBcrypt(req.currentPassword()) || !encoder.matches(req.currentPassword(), admin.getPasswordHash())) {
            loginGuard.onFailure(account);
            throw ApiException.validation("currentPassword", Msg.CURRENT_PASSWORD_WRONG);
        }
        loginGuard.onSuccess(account);
        // admins get a stronger rule than shops: at least 10 characters
        if (!InputRules.isValidPassword(req.newPassword()) || req.newPassword().length() < 10) {
            throw ApiException.validation("newPassword", Msg.ADMIN_PASSWORD_RULE);
        }
        if (encoder.matches(req.newPassword(), admin.getPasswordHash())) throw ApiException.validation("newPassword", Msg.PASSWORD_SAME);
        admin.setPasswordHash(encoder.encode(req.newPassword()));
        admin.bumpTokenVersion();
        admins.saveAndFlush(admin);
        return new AuthDtos.TokenResponse(jwt.issueAccessToken(admin.getId(), Role.ADMIN, admin.getTokenVersion()));
    }

    @Transactional
    public void logoutAll(long adminId) {
        admins.findById(adminId).orElseThrow(ApiException::unauthorized).bumpTokenVersion();
    }

    @Transactional(readOnly = true)
    public AuthDtos.AdminUser me(long adminId) {
        return admins.findById(adminId).map(AdminAuthService::toDto).orElseThrow(ApiException::unauthorized);
    }

    static AuthDtos.AdminUser toDto(Admin a) {
        return new AuthDtos.AdminUser(a.getId(), a.getName(), a.getEmail());
    }
}
