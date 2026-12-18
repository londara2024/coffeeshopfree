package com.morningbean.shopmenu.controller;

import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.shopmenu.service.CategoryService;
import com.morningbean.shopmenu.service.ProductService;
import com.morningbean.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Categories and products of the authenticated shop. */
@RestController
@Tag(name = "4. Shop – menu (categories & products)", description = "Manage the shop's menu. Needs a **shop** token.")
@RequestMapping("/api/shop")
public class ShopMenuController {
    private final CategoryService categories;
    private final ProductService products;

    public ShopMenuController(CategoryService categories, ProductService products) {
        this.categories = categories;
        this.products = products;
    }

    // ---------- categories ----------

    @Operation(summary = "List categories", description = "Ordered by `sortOrder`, with product counts.")
    @GetMapping("/categories")
    public List<MenuDtos.ShopCategory> categories() {
        return categories.list(CurrentUser.shopId());
    }

    @Operation(summary = "Create a category")
    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public MenuDtos.ShopCategory createCategory(@Valid @RequestBody MenuDtos.CategoryRequest req) {
        return categories.create(CurrentUser.shopId(), req);
    }

    @Operation(summary = "Reorder categories", description = "Send all category ids in the new order.")
    @PutMapping("/categories/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorder(@Valid @RequestBody MenuDtos.ReorderRequest req) {
        categories.reorder(CurrentUser.shopId(), req.ids());
    }

    @Operation(summary = "Rename a category")
    @PutMapping("/categories/{id:\\d+}")
    public MenuDtos.ShopCategory renameCategory(@PathVariable long id, @Valid @RequestBody MenuDtos.CategoryRequest req) {
        return categories.rename(CurrentUser.shopId(), id, req);
    }

    @Operation(summary = "Delete a category", description = "Its products are kept with no category.")
    @DeleteMapping("/categories/{id:\\d+}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable long id) {
        categories.delete(CurrentUser.shopId(), id);
    }

    // ---------- products ----------

    @Operation(summary = "List products", description = "Optional filters: `categoryId`, `q` (name search).")
    @GetMapping("/products")
    public List<MenuDtos.ShopProduct> products(@RequestParam(required = false) Long categoryId,
                                               @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String q) {
        return products.list(CurrentUser.shopId(), categoryId, q);
    }

    @Operation(summary = "Get one product")
    @GetMapping("/products/{id:\\d+}")
    public MenuDtos.ShopProduct product(@PathVariable long id) {
        return products.get(CurrentUser.shopId(), id);
    }

    @Operation(summary = "Create a product", description = "Sizes S/M/L (or a single `ONE` price) in USD and KHR, plus add-ons.")
    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    public MenuDtos.ShopProduct createProduct(@Valid @RequestBody MenuDtos.ProductRequest req) {
        return products.create(CurrentUser.shopId(), req);
    }

    @Operation(summary = "Update a product", description = "Full replace, including sizes and add-ons.")
    @PutMapping("/products/{id:\\d+}")
    public MenuDtos.ShopProduct updateProduct(@PathVariable long id, @Valid @RequestBody MenuDtos.ProductRequest req) {
        return products.update(CurrentUser.shopId(), id, req);
    }

    @Operation(summary = "Delete a product", description = "Soft delete: old orders keep their copy of the product.")
    @DeleteMapping("/products/{id:\\d+}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProduct(@PathVariable long id) {
        products.delete(CurrentUser.shopId(), id);
    }

    @Operation(summary = "Show/hide or mark out of stock", description = "Send `visible` and/or `outOfStock`.")
    @PatchMapping("/products/{id:\\d+}")
    public MenuDtos.ShopProduct patchProduct(@PathVariable long id, @RequestBody MenuDtos.ProductPatchRequest req) {
        return products.patch(CurrentUser.shopId(), id, req);
    }
}
