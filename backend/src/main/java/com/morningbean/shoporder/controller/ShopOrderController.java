package com.morningbean.shoporder.controller;

import com.morningbean.shoporder.dto.OrderDtos;
import com.morningbean.shoporder.service.ShopOrderService;
import com.morningbean.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "5. Shop – orders", description = "Incoming customer orders. Needs a **shop** token.")
@RequestMapping("/api/shop/orders")
public class ShopOrderController {
    private final ShopOrderService orders;

    public ShopOrderController(ShopOrderService orders) {
        this.orders = orders;
    }

    @Operation(summary = "List orders for a day", description = "`date` (YYYY-MM-DD, default today), `status` ALL / ACTIVE / COMPLETED, `q` (order no., name or phone). Newest first, with counts.")
    @GetMapping
    public OrderDtos.ShopOrderList list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String status,
            @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 100) String q) {
        return orders.list(CurrentUser.shopId(), date, status, q);
    }

    @Operation(summary = "New orders since an id", description = "Poll every few seconds with the highest order id you have seen. Used for the new-order sound alert.")
    @GetMapping("/new")
    public List<OrderDtos.ShopOrder> newOrders(@RequestParam(required = false) Long afterId) {
        return orders.newSince(CurrentUser.shopId(), afterId);
    }

    @Operation(summary = "Update order status or paid flag", description = "Setting `COMPLETED` also sets `completedAt`.")
    @PatchMapping("/{id:\\d+}")
    public OrderDtos.ShopOrder patch(@PathVariable long id, @RequestBody OrderDtos.OrderPatchRequest req) {
        return orders.patch(CurrentUser.shopId(), id, req);
    }
}
