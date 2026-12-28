package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.config.AppProperties;
import com.morningbean.shop.service.SettingsService;
import com.morningbean.shop.service.UploadService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminSettingsServiceTest {
    private SettingsService settings;
    private UploadService uploads;
    private AdminActivityLogRepository logs;
    private AdminSettingsService service;

    @BeforeEach
    void setUp() {
        settings = mock(SettingsService.class);
        uploads = mock(UploadService.class);
        logs = mock(AdminActivityLogRepository.class);
        AppProperties props = mock(AppProperties.class);
        when(props.platform()).thenReturn(new AppProperties.Platform("", "", "MORNING BEAN", "PHNOM PENH"));
        service = new AdminSettingsService(settings, uploads, props, logs);
    }

    @Test
    void savesBothLinksTrimmed() {
        service.updatePaymentQr(1L, new AdminDtos.UpdatePaymentQrRequest(
                "  https://example.com/qr.png ", "https://pay.example.com/abc"));
        verify(settings).set(SettingsService.PLATFORM_QR_IMAGE_URL, "https://example.com/qr.png");
        verify(settings).set(SettingsService.PLATFORM_PAY_LINK, "https://pay.example.com/abc");
        verify(logs).save(any());
    }

    @Test
    void addsHttpsWhenTheLinkHasNoScheme() {
        service.updatePaymentQr(1L, new AdminDtos.UpdatePaymentQrRequest(null, " pay.ababank.com/oRF8/12nak3mn "));
        verify(settings).set(SettingsService.PLATFORM_PAY_LINK, "https://pay.ababank.com/oRF8/12nak3mn");
    }

    @Test
    void emptyValuesRemoveTheSetting() {
        service.updatePaymentQr(1L, new AdminDtos.UpdatePaymentQrRequest("", null));
        verify(settings).set(SettingsService.PLATFORM_QR_IMAGE_URL, null);
        verify(settings).set(SettingsService.PLATFORM_PAY_LINK, null);
    }

    @Test
    void rejectsNonHttpLinks() {
        for (String bad : new String[]{"javascript:alert(1)", "ftp://example.com/qr.png",
                "https://", "data:image/png;base64,AAAA"}) {
            assertThatThrownBy(() -> service.updatePaymentQr(1L, new AdminDtos.UpdatePaymentQrRequest(bad, null)))
                    .as(bad).isInstanceOf(ApiException.class);
        }
        assertThatThrownBy(() -> service.updatePaymentQr(1L,
                new AdminDtos.UpdatePaymentQrRequest(null, "https://example.com/" + "a".repeat(250))))
                .isInstanceOf(ApiException.class);
        verify(settings, never()).set(anyString(), any());
    }

    @Test
    void uploadMakesTheFileTheQrImage() {
        MockMultipartFile file = new MockMultipartFile("file", "qr.png", "image/png", new byte[]{1});
        when(uploads.storeImage(file)).thenReturn("http://localhost:8081/uploads/abc.png");
        service.uploadPaymentQr(1L, file);
        verify(settings).set(SettingsService.PLATFORM_QR_IMAGE_URL, "http://localhost:8081/uploads/abc.png");
        verify(settings, never()).set(SettingsService.PLATFORM_PAY_LINK, null);
    }
}
