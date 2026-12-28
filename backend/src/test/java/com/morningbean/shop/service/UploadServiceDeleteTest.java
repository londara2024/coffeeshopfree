package com.morningbean.shop.service;

import com.morningbean.config.AppProperties;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class UploadServiceDeleteTest {
    @TempDir
    Path dir;

    private UploadService service() {
        AppProperties props = mock(AppProperties.class);
        when(props.uploadDir()).thenReturn(dir.toString());
        when(props.publicBase()).thenReturn("http://192.168.18.30:8081");
        return new UploadService(props);
    }

    @Test
    void deletesStoredFilesEvenUnderAnOlderAddress() throws Exception {
        Path f = Files.writeString(dir.resolve("0123456789abcdef0123456789abcdef.png"), "x");
        service().deleteStored("http://localhost:8081/uploads/0123456789abcdef0123456789abcdef.png");
        assertThat(f).doesNotExist();
    }

    @Test
    void ignoresExternalLinksAndOtherNames() throws Exception {
        Path keep = Files.writeString(dir.resolve("keep.png"), "x");
        UploadService s = service();
        s.deleteStored("https://example.com/qr.png");
        s.deleteStored("http://localhost:8081/uploads/keep.png");
        s.deleteStored("http://localhost:8081/uploads/../../etc/passwd");
        s.deleteStored(null);
        s.deleteStored("http://localhost:8081/uploads/ffffffffffffffffffffffffffffffff.jpg"); // missing: no error
        assertThat(keep).exists();
    }
}
