package com.morningbean.auth.dto;

import com.morningbean.shop.dto.ShopDtos;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Shop-owner and admin authentication payloads. */
public final class AuthDtos {
    private AuthDtos() {}

    public record SlugAvailableResponse(boolean available) {}

    public record RegisterRequest(
            @NotBlank(message = "សូមបញ្ចូលឈ្មោះហាង") @Size(max = 150, message = "ឈ្មោះហាងវែងពេក") String name,
            @NotBlank(message = "សូមបញ្ចូល URL ហាង") @Size(max = 40, message = "URL ហាងវែងពេក") String slug,
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone,
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String password) {}

    public record ShopLoginRequest(
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone,
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String password) {}

    public record ShopAuthResponse(String token, ShopDtos.ShopProfile shop) {}

    public record ForgotPasswordRequest(@NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone) {}

    public record VerifyCodeRequest(
            @NotBlank(message = "សូមបញ្ចូលលេខទូរស័ព្ទ") @Size(max = 20, message = "លេខទូរស័ព្ទមិនត្រឹមត្រូវ") String phone,
            @NotBlank(message = "សូមបញ្ចូលលេខកូដ") @Size(max = 10, message = "លេខកូដមិនត្រឹមត្រូវ") String code) {}

    public record ResetTokenResponse(String resetToken) {}

    /** Change password while logged in (shop or admin). Other devices are logged out. */
    public record ChangePasswordRequest(
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្ន") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String currentPassword,
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់ថ្មី") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String newPassword) {}

    /** New token for this device after the old ones were revoked. */
    public record TokenResponse(String token) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "តំណកំណត់ពាក្យសម្ងាត់មិនត្រឹមត្រូវ") @Size(max = 2000, message = "តំណកំណត់ពាក្យសម្ងាត់មិនត្រឹមត្រូវ") String resetToken,
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់ថ្មី") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String newPassword) {}

    public record AdminLoginRequest(
            @NotBlank(message = "សូមបញ្ចូលអ៊ីមែល") @Size(max = 254, message = "អ៊ីមែលវែងពេក") String email,
            @NotBlank(message = "សូមបញ្ចូលពាក្យសម្ងាត់") @Size(max = 100, message = "ពាក្យសម្ងាត់វែងពេក") String password,
            @Size(max = 10, message = "លេខកូដមិនត្រឹមត្រូវ") String code) {}

    public record AdminUser(long id, String name, String email) {}

    public record AdminAuthResponse(String token, AdminUser admin) {}
}
