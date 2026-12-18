package com.morningbean.security;

/** Authenticated caller: the shop id or admin id from the JWT {@code sub} claim, and its role. */
public record AuthPrincipal(long id, Role role) {
}
