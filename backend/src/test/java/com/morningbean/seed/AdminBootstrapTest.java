package com.morningbean.seed;

import com.morningbean.admin.repository.AdminRepository;
import com.morningbean.config.BootstrapAdminProperties;
import com.morningbean.domain.Admin;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminBootstrapTest {
    private static final String GOOD_PASSWORD = "Str0ng-Passw0rd";

    private AdminRepository admins;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);

    @BeforeEach
    void setUp() {
        admins = mock(AdminRepository.class);
    }

    private AdminBootstrap bootstrap(String email, String password, String name, String totp) {
        return new AdminBootstrap(admins, encoder, new BootstrapAdminProperties(email, password, name, totp));
    }

    private Admin saved() {
        ArgumentCaptor<Admin> captor = ArgumentCaptor.forClass(Admin.class);
        verify(admins).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    @Test
    void createsFirstAdminWhenNoneExists() {
        when(admins.count()).thenReturn(0L);
        bootstrap("  Owner@Example.COM ", GOOD_PASSWORD, "Dara", "").run();

        Admin a = saved();
        assertThat(a.getEmail()).isEqualTo("owner@example.com");
        assertThat(a.getName()).isEqualTo("Dara");
        assertThat(encoder.matches(GOOD_PASSWORD, a.getPasswordHash())).isTrue();
        assertThat(a.isTwoFactorEnabled()).isFalse();
        assertThat(a.getTwoFactorSecret()).isNull();
    }

    @Test
    void totpSecretTurnsOnTwoFactor() {
        when(admins.count()).thenReturn(0L);
        bootstrap("owner@example.com", GOOD_PASSWORD, "Super Admin", "jbsw y3dp ehpk 3pxp").run();

        Admin a = saved();
        assertThat(a.isTwoFactorEnabled()).isTrue();
        assertThat(a.getTwoFactorSecret()).isEqualTo("JBSWY3DPEHPK3PXP");
    }

    @Test
    void doesNothingWhenAnAdminAlreadyExists() {
        when(admins.count()).thenReturn(1L);
        bootstrap("owner@example.com", "short", "", "").run(); // invalid values are ignored too: it never creates

        verify(admins, never()).saveAndFlush(any());
    }

    @Test
    void notConfiguredOnlyWarns() {
        when(admins.count()).thenReturn(0L);
        bootstrap("", "", "Super Admin", "").run();

        verify(admins, never()).saveAndFlush(any());
    }

    @Test
    void refusesToStartWithInvalidSettings() {
        when(admins.count()).thenReturn(0L);

        assertThatThrownBy(() -> bootstrap("owner@example.com", "", "Super Admin", "").run())
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("ADMIN_PASSWORD is empty");
        assertThatThrownBy(() -> bootstrap("", GOOD_PASSWORD, "Super Admin", "").run())
                .hasMessageContaining("ADMIN_EMAIL is empty");
        assertThatThrownBy(() -> bootstrap("not-an-email", GOOD_PASSWORD, "Super Admin", "").run())
                .hasMessageContaining("ADMIN_EMAIL is not a valid email");
        assertThatThrownBy(() -> bootstrap("owner@example.com", "123456789", "Super Admin", "").run())
                .hasMessageContaining("at least 10 characters");
        assertThatThrownBy(() -> bootstrap("owner@example.com", GOOD_PASSWORD, "Super Admin", "not base32 !").run())
                .hasMessageContaining("ADMIN_TOTP_SECRET is not base32");
        assertThatThrownBy(() -> bootstrap("owner@example.com", GOOD_PASSWORD, "Super Admin", "JBSWY3DP").run())
                .hasMessageContaining("ADMIN_TOTP_SECRET is too short");
        verify(admins, never()).saveAndFlush(any());
    }

    @Test
    void blankNameFallsBackToDefault() {
        when(admins.count()).thenReturn(0L);
        bootstrap("owner@example.com", GOOD_PASSWORD, "  ", "").run();

        assertThat(saved().getName()).isEqualTo("Super Admin");
    }
}
