package com.morningbean.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class OpenApiDescriptionTest {

    @Test
    void productionDocsShowNoDemoLoginsOrPasswords() {
        String text = OpenApiConfig.description(true);
        assertThat(text).doesNotContain("Admin@123", "123456", "012345678", "morningbean.local", "Demo data");
        assertThat(text).contains("Home Coffee", "<password>");
    }

    @Test
    void devDocsKeepTheDemoLogins() {
        String text = OpenApiConfig.description(false);
        assertThat(text).contains("Admin@123", "012345678", "Demo data");
    }
}
