package com.morningbean.security;

public enum Role {
    SHOP, ADMIN;

    public String authority() {
        return "ROLE_" + name();
    }
}
