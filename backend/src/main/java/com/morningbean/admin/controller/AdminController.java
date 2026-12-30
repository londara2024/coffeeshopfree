package com.morningbean.admin.controller;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.service.AdminBackupService;
import com.morningbean.admin.service.AdminService;
import com.morningbean.admin.service.AdminShopDeleteService;
import com.morningbean.admin.service.AdminSettingsService;
import com.morningbean.auth.service.AdminAuthService;
import com.morningbean.auth.dto.AuthDtos;
import com.morningbean.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@Tag(name = "6. Admin", description = "Platform administration. Needs an **admin** token.")
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService admin;
    private final AdminAuthService adminAuth;
    private final AdminSettingsService settings;
    private final AdminShopDeleteService shopDelete;
    private final AdminBackupService backups;

    public AdminController(AdminService admin, AdminAuthService adminAuth, AdminSettingsService settings,
                           AdminShopDeleteService shopDelete, AdminBackupService backups) {
        this.admin = admin;
        this.adminAuth = adminAuth;
        this.settings = settings;
        this.shopDelete = shopDelete;
        this.backups = backups;
    }

    @Operation(summary = "List database backups",
            description = "Backups made by the db-backup container (nightly and on request), newest first. "
                    + "`available` is false when the backup service isn't set up.")
    @GetMapping("/backups")
    public AdminDtos.BackupList backups() {
        return backups.list();
    }

    @Operation(summary = "Make a database backup now",
            description = "Asks the db-backup container for a backup; it appears in the list within a few seconds.")
    @PostMapping("/backups")
    @ResponseStatus(org.springframework.http.HttpStatus.ACCEPTED)
    public AdminDtos.BackupList requestBackup() {
        return backups.requestBackup(CurrentUser.adminId());
    }

    @Operation(summary = "Download a database backup",
            description = "A gzipped SQL file (pg_dump). Restore: gunzip, then psql -f. Contains ALL data: keep it safe.")
    @GetMapping("/backups/{name:.+}")
    public ResponseEntity<FileSystemResource> downloadBackup(@PathVariable String name) {
        var file = backups.file(CurrentUser.adminId(), name);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/gzip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(name).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new FileSystemResource(file));
    }

    @Operation(summary = "Delete a database backup",
            description = "Removes one backup file for good. 404 if there is no such backup. Logged in the activity log.")
    @DeleteMapping("/backups/{name:.+}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void deleteBackup(@PathVariable String name) {
        backups.delete(CurrentUser.adminId(), name);
    }

    @Operation(summary = "Get the subscription payment QR",
            description = "The QR image (uploaded or a link) and optional payment link shops see on their subscription page, "
                    + "plus the KHQR from the server settings that is used when no image is set.")
    @GetMapping("/settings/payment-qr")
    public AdminDtos.PaymentQrSettings paymentQr() {
        return settings.paymentQr();
    }

    @Operation(summary = "Set the subscription payment QR link and payment link",
            description = "`qrImageUrl`: link to a QR image; `payLink`: payment link. https:// or http://, at most 255 characters. Empty = remove.")
    @PutMapping("/settings/payment-qr")
    public AdminDtos.PaymentQrSettings updatePaymentQr(@Valid @RequestBody AdminDtos.UpdatePaymentQrRequest req) {
        return settings.updatePaymentQr(CurrentUser.adminId(), req);
    }

    @Operation(summary = "Upload the subscription payment QR image",
            description = "Multipart field `file`: JPG or PNG, at most 2 MB. Becomes the QR image; the payment link is kept.")
    @PostMapping(path = "/settings/payment-qr/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AdminDtos.PaymentQrSettings uploadPaymentQr(@RequestParam("file") MultipartFile file) {
        return settings.uploadPaymentQr(CurrentUser.adminId(), file);
    }

    @Operation(summary = "Get my admin profile")
    @GetMapping("/me")
    public AuthDtos.AdminUser me() {
        return adminAuth.me(CurrentUser.adminId());
    }

    @Operation(summary = "Change admin password",
            description = "At least 10 characters. Logs out every other device and returns a new token for this one.")
    @PutMapping("/me/password")
    public AuthDtos.TokenResponse changePassword(@Valid @RequestBody AuthDtos.ChangePasswordRequest req) {
        return adminAuth.changePassword(CurrentUser.adminId(), req);
    }

    @Operation(summary = "Log out on all devices", description = "Every token of this admin stops working, including this one.")
    @PostMapping("/me/logout-all")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void logoutAll() {
        adminAuth.logoutAll(CurrentUser.adminId());
    }

    @Operation(summary = "List shops", description = "Filters: `status` (FREE/PAID/CLOSED), `q`. Paged with `page` and `size`. Includes totals per status.")
    @GetMapping("/shops")
    public AdminDtos.AdminShopPage shops(@RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String status,
                                         @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String q,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        return admin.shops(status, q, page, size);
    }

    @Operation(summary = "Get one shop", description = "Includes product and order counts.")
    @GetMapping("/shops/{id:\\d+}")
    public AdminDtos.AdminShopDetail shop(@PathVariable long id) {
        return admin.shop(id);
    }

    @Operation(summary = "Close a shop", description = "The menu stops working; data is kept. Logged in the activity log.")
    @PostMapping("/shops/{id:\\d+}/close")
    public AdminDtos.AdminShop close(@PathVariable long id) {
        return admin.close(CurrentUser.adminId(), id);
    }

    @Operation(summary = "Delete a shop permanently",
            description = "Removes the shop and everything that belongs to it: categories, products, orders, "
                    + "subscription payments, Telegram bot and uploaded images. Cannot be undone. "
                    + "`confirm` must be the shop's slug.")
    @DeleteMapping("/shops/{id:\\d+}")
    public AdminDtos.DeletedShop deleteShop(@PathVariable long id,
                                            @RequestParam @jakarta.validation.constraints.Size(max = 100) String confirm) {
        return shopDelete.delete(CurrentUser.adminId(), id, confirm);
    }

    @Operation(summary = "Reopen a shop", description = "Back to PAID or FREE, depending on the expiry date. Returns 400 if it has expired.")
    @PostMapping("/shops/{id:\\d+}/reopen")
    public AdminDtos.AdminShop reopen(@PathVariable long id) {
        return admin.reopen(CurrentUser.adminId(), id);
    }

    @Operation(summary = "Change a shop's expiry date",
            description = "Body: `{ \"expiresOn\": \"2027-01-31\" }` (Asia/Phnom_Penh day, time of day kept). "
                    + "A shop closed as EXPIRED opens again when the day is in the future; one closed by the admin stays closed; "
                    + "an open shop whose new expiry has passed is closed now. Logged in the activity log.")
    @PutMapping("/shops/{id:\\d+}/expiry")
    public AdminDtos.AdminShop updateExpiry(@PathVariable long id, @Valid @RequestBody AdminDtos.UpdateExpiryRequest req) {
        return admin.updateExpiry(CurrentUser.adminId(), id, req.expiresOn());
    }

    @Operation(summary = "List subscription payments", description = "Filter: `status` (PENDING/VERIFIED/REJECTED). Includes this month's revenue and the pending count.")
    @GetMapping("/payments")
    public AdminDtos.AdminPaymentPage payments(@RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String status,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return admin.payments(status, page, size);
    }

    @Operation(summary = "Approve a payment", description = "Extends the shop's expiry by the paid months and sets the shop to PAID.")
    @PostMapping("/payments/{id:\\d+}/approve")
    public AdminDtos.AdminPayment approve(@PathVariable long id) {
        return admin.approve(CurrentUser.adminId(), id);
    }

    @Operation(summary = "Reject a payment", description = "Body: `{ \"reason\": \"...\" }`.")
    @PostMapping("/payments/{id:\\d+}/reject")
    public AdminDtos.AdminPayment reject(@PathVariable long id,
                                         @Valid @RequestBody(required = false) AdminDtos.RejectRequest req) {
        return admin.reject(CurrentUser.adminId(), id, req == null ? null : req.reason());
    }
}
