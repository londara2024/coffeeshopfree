package com.morningbean.shopmenu.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.morningbean.domain.PaymentQrType;
import com.morningbean.domain.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

/** Categories, products and the public menu. */
public final class MenuDtos {
    private MenuDtos() {}

    // ---------- categories ----------
    public record CategoryDto(long id, String name) {}

    public record ShopCategory(long id, String name, int sortOrder, long productCount) {}

    public record CategoryRequest(
            @NotBlank(message = "សូមបញ្ចូលឈ្មោះប្រភេទ")
            @jakarta.validation.constraints.Size(max = 100, message = "ឈ្មោះប្រភេទវែងពេក") String name) {}

    public record ReorderRequest(@NotNull(message = "សូមបំពេញព័ត៌មាននេះ")
                                 @jakarta.validation.constraints.Size(max = 500, message = "ប្រភេទច្រើនពេក")
                                 List<@NotNull Long> ids) {}

    // ---------- products ----------
    public record ProductSizeDto(
            @NotNull(message = "សូមជ្រើសរើសទំហំ") Size size,
            @NotNull(message = "សូមបញ្ចូលតម្លៃ") @DecimalMin(value = "0", message = "តម្លៃមិនត្រឹមត្រូវ")
            @DecimalMax(value = "99999.99", message = "តម្លៃមិនត្រឹមត្រូវ")
            @Digits(integer = 8, fraction = 2, message = "តម្លៃមិនត្រឹមត្រូវ") BigDecimal priceUsd,
            @NotNull(message = "សូមបញ្ចូលតម្លៃ") @Min(value = 0, message = "តម្លៃមិនត្រឹមត្រូវ")
            @Max(value = 400_000_000, message = "តម្លៃមិនត្រឹមត្រូវ") Integer priceKhr,
            @JsonProperty("isDefault") Boolean isDefault) {}

    public record ProductAddonDto(long id, String name, BigDecimal priceUsd, int priceKhr) {}

    public record AddonRequest(
            @NotBlank(message = "សូមបញ្ចូលឈ្មោះ")
            @jakarta.validation.constraints.Size(max = 100, message = "ឈ្មោះវែងពេក") String name,
            @DecimalMin(value = "0", message = "តម្លៃមិនត្រឹមត្រូវ")
            @DecimalMax(value = "99999.99", message = "តម្លៃមិនត្រឹមត្រូវ")
            @Digits(integer = 8, fraction = 2, message = "តម្លៃមិនត្រឹមត្រូវ") BigDecimal priceUsd,
            @Min(value = 0, message = "តម្លៃមិនត្រឹមត្រូវ")
            @Max(value = 400_000_000, message = "តម្លៃមិនត្រឹមត្រូវ") Integer priceKhr) {}

    public record PublicProduct(
            long id, Long categoryId, String name, String description, String imageUrl,
            boolean hasSugarLevel, boolean outOfStock, List<ProductSizeDto> sizes, List<ProductAddonDto> addons) {}

    public record ShopProduct(
            long id, Long categoryId, String name, String description, String imageUrl,
            boolean hasSugarLevel, boolean outOfStock, List<ProductSizeDto> sizes, List<ProductAddonDto> addons,
            boolean visible, String categoryName, int sortOrder) {}

    public record ProductRequest(
            @NotBlank(message = "សូមបញ្ចូលឈ្មោះផលិតផល")
            @jakarta.validation.constraints.Size(max = 150, message = "ឈ្មោះផលិតផលវែងពេក") String name,
            Long categoryId,
            @jakarta.validation.constraints.Size(max = 500, message = "ការពិពណ៌នាវែងពេក") String description,
            @jakarta.validation.constraints.Size(max = 500, message = "តំណរូបភាពវែងពេក") String imageUrl,
            Boolean hasSugarLevel,
            Boolean visible,
            Boolean outOfStock,
            @NotNull(message = "ត្រូវមានតម្លៃយ៉ាងតិច ១ ទំហំ និងច្រើនបំផុត ៤")
            @jakarta.validation.constraints.Size(min = 1, max = 4, message = "ត្រូវមានតម្លៃយ៉ាងតិច ១ ទំហំ និងច្រើនបំផុត ៤")
            List<@Valid @NotNull ProductSizeDto> sizes,
            @jakarta.validation.constraints.Size(max = 30, message = "ជម្រើសបន្ថែមច្រើនពេក")
            List<@Valid @NotNull AddonRequest> addons) {}

    public record ProductPatchRequest(Boolean visible, Boolean outOfStock) {}

    // ---------- public product search (no login) ----------
    /** A visible product of an open shop, with the shop it belongs to. */
    public record PublicProductItem(
            long id, String name, String description, String imageUrl,
            boolean hasSugarLevel, boolean outOfStock,
            Long categoryId, String categoryName,
            long shopId, String shopName, String shopSlug,
            List<ProductSizeDto> sizes, List<ProductAddonDto> addons) {}

    public record PublicProductPage(
            List<PublicProductItem> items, int page, int size, long totalItems, int totalPages) {}

    // ---------- public menu ----------
    public record PublicShop(
            long id, String name, String slug, String phone, String logoUrl, boolean open,
            PaymentQrType paymentQrType, String paymentQrUrl,
            List<CategoryDto> categories, List<PublicProduct> products) {}
}
