package com.morningbean.publicapi.controller;

import com.morningbean.publicapi.service.PublicProductService;
import com.morningbean.publicapi.service.PublicService;
import com.morningbean.shopmenu.dto.MenuDtos;
import com.morningbean.shoporder.dto.OrderDtos;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "1. Customer – menu & orders", description = "Public endpoints for the customer menu website. No login needed.")
@RequestMapping("/api/public")
public class PublicController {
    private final PublicService service;
    private final PublicProductService productService;

    public PublicController(PublicService service, PublicProductService productService) {
        this.service = service;
        this.productService = productService;
    }

    @Operation(summary = "Get a shop's menu", description = "Shop info, categories and visible products. `open=false` means the shop is closed (categories and products are then empty).")
    @GetMapping("/shops/{slug}")
    public MenuDtos.PublicShop shop(@PathVariable String slug) {
        return service.shop(slug);
    }

    /** Optional header: send the same random key again (retry, double tap) and you get the first order back, not a second one. */
    static final String IDEMPOTENCY_HEADER = "Idempotency-Key";

    @Operation(summary = "Send an order", description = "The server recalculates every price from the database. Totals sent by the client are ignored. Notifies the shop on Telegram. "
            + "Optional `Idempotency-Key` header (8-64 chars of A-Z a-z 0-9 _ -): repeating a request with the same key returns the order already created instead of a duplicate.")
    @PostMapping("/shops/{slug}/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDtos.PublicOrder createOrder(@PathVariable String slug,
                                             @Valid @RequestBody OrderDtos.CreateOrderRequest req,
                                             @RequestHeader(name = IDEMPOTENCY_HEADER, required = false) String idempotencyKey) {
        return service.createOrder(slug, req, idempotencyKey);
    }

    @Operation(summary = "Send an order by shopId / shopName (no login)",
            description = """
                    Same as `POST /shops/{slug}/orders`, but the shop is chosen in the body:
                    * `shopId` only → that shop.
                    * `shopName` only → exact name match (case-insensitive). 404 if none; 409 if several shops share the name (send `shopId`).
                    * both → they must be the same shop, otherwise 400 on `shopName`.
                    * neither → 400.

                    Every product must belong to that shop. Prices are recalculated on the server. A closed shop returns 423.
                    Supports the same optional `Idempotency-Key` header.""")
    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDtos.PublicOrder placeOrder(@Valid @RequestBody OrderDtos.PlaceOrderRequest req,
                                            @RequestHeader(name = IDEMPOTENCY_HEADER, required = false) String idempotencyKey) {
        return service.placeOrder(req, idempotencyKey);
    }

    @Operation(summary = "Customer order history (phone or order number)",
            description = "Send `phone` (the number used when ordering) → that phone's latest 50 orders at this shop, newest first "
                    + "(empty when none). Send `orderNo` (shown as #1024) → that one order, 404 if there is none. Send both → the "
                    + "phone's orders if that phone placed that order, else 404. Each order has its `token` for `GET /orders/{token}`. "
                    + "Tight rate limit.")
    @PostMapping("/shops/{slug}/orders/lookup")
    public List<OrderDtos.PublicOrder> orderHistory(@PathVariable String slug,
                                                    @Valid @RequestBody OrderDtos.OrderLookupRequest req) {
        return service.orderHistory(slug, req);
    }

    @Operation(summary = "Get an order by its public token", description = "Used by the order confirmation page.")
    @GetMapping("/orders/{token}")
    public OrderDtos.PublicOrder order(@PathVariable String token) {
        return service.order(token);
    }

    // ---------- products (no login) ----------

    @Operation(summary = "Search products (no login)",
            description = "Visible products of shops that are not closed. Every filter is optional and they can be "
                    + "combined: `shopId` (exact), `shopName` (contains, case-insensitive), `categoryId` (exact), "
                    + "`q` (product name contains). Sorted by shop name, then menu order. Paged: `page` from 0, "
                    + "`size` 1–100 (default 20).")
    @GetMapping("/products")
    public MenuDtos.PublicProductPage products(
            @Parameter(description = "Only products of this shop", example = "1")
            @RequestParam(required = false) Long shopId,
            @Parameter(description = "Shop name contains this text (case-insensitive)", example = "Morning Bean")
            @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String shopName,
            @Parameter(description = "Only products in this category", example = "1")
            @RequestParam(required = false) Long categoryId,
            @Parameter(description = "Product name contains this text", example = "ឡាតេ")
            @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String q,
            @Parameter(description = "Page number, starting at 0", example = "0")
            @RequestParam(required = false) Integer page,
            @Parameter(description = "Page size, 1–100", example = "20")
            @RequestParam(required = false) Integer size) {
        return productService.search(shopId, shopName, categoryId, q, page, size);
    }

    @Operation(summary = "Get one product (no login)",
            description = "404 if the product is hidden or deleted, or its shop is closed.")
    @GetMapping("/products/{id:\\d+}")
    public MenuDtos.PublicProductItem product(@PathVariable long id) {
        return productService.get(id);
    }
}
