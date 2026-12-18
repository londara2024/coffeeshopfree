package com.morningbean.telegram.event;

/** Published inside the create-order transaction; handled after commit. */
public record OrderCreatedEvent(long orderId) {
}
