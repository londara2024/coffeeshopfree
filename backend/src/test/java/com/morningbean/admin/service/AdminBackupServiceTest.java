package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.config.BackupProperties;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

class AdminBackupServiceTest {
    @TempDir
    Path dir;

    private final AdminActivityLogRepository logs = mock(AdminActivityLogRepository.class);

    private AdminBackupService service(String d) {
        return new AdminBackupService(new BackupProperties(d), logs);
    }

    @Test
    void notAvailableWithoutTheBackupFolder() {
        assertThat(service("").list().available()).isFalse();
        assertThat(service(dir.toString()).list().available()).isFalse(); // db-backup hasn't created requests/
        assertThatThrownBy(() -> service("").requestBackup(1L)).isInstanceOf(ApiException.class);
    }

    @Test
    void listsOnlyBackupFilesNewestFirst() throws Exception {
        Files.createDirectories(dir.resolve("requests"));
        Files.writeString(dir.resolve("morning_bean_20261226_030000.sql.gz"), "a");
        Files.writeString(dir.resolve("morning_bean_20261227_030000.sql.gz"), "bb");
        Files.writeString(dir.resolve("morning_bean_20261227_040000.sql.gz.part"), "x");
        Files.writeString(dir.resolve("notes.txt"), "x");

        AdminDtos.BackupList list = service(dir.toString()).list();
        assertThat(list.available()).isTrue();
        assertThat(list.items()).extracting(AdminDtos.BackupFile::name)
                .containsExactly("morning_bean_20261227_030000.sql.gz", "morning_bean_20261226_030000.sql.gz");
        assertThat(list.items().get(0).sizeBytes()).isEqualTo(2);
    }

    @Test
    void requestWritesTheRequestTime() throws Exception {
        Files.createDirectories(dir.resolve("requests"));
        AdminDtos.BackupList list = service(dir.toString()).requestBackup(1L);
        assertThat(Files.readString(dir.resolve("requests/latest"))).isNotBlank();
        assertThat(list.lastRequestAt()).isNotNull();
    }

    @Test
    void downloadsOnlyExistingBackupFiles() throws Exception {
        Files.createDirectories(dir.resolve("requests"));
        Files.writeString(dir.resolve("morning_bean_20261227_030000.sql.gz"), "a");
        AdminBackupService s = service(dir.toString());

        assertThat(s.file(1L, "morning_bean_20261227_030000.sql.gz")).exists();
        for (String bad : new String[]{"morning_bean_20261228_030000.sql.gz", "../etc/passwd", "requests/latest",
                "morning_bean_20261227_030000.sql.gz/../../x", null}) {
            assertThatThrownBy(() -> s.file(1L, bad)).as(String.valueOf(bad)).isInstanceOf(ApiException.class);
        }
    }

    @Test
    void deletesOnlyExistingBackupFiles() throws Exception {
        Files.createDirectories(dir.resolve("requests"));
        Path keep = Files.writeString(dir.resolve("morning_bean_20261226_030000.sql.gz"), "a");
        Path gone = Files.writeString(dir.resolve("morning_bean_20261227_030000.sql.gz"), "b");
        Path latest = Files.writeString(dir.resolve("requests").resolve("latest"), "x");
        AdminBackupService s = service(dir.toString());

        s.delete(1L, "morning_bean_20261227_030000.sql.gz");
        assertThat(gone).doesNotExist();
        assertThat(keep).exists();
        org.mockito.Mockito.verify(logs).save(org.mockito.ArgumentMatchers.any());

        for (String bad : new String[]{"morning_bean_20261227_030000.sql.gz", "../etc/passwd", "requests/latest",
                "morning_bean_20261226_030000.sql.gz/../../x", null}) {
            assertThatThrownBy(() -> s.delete(1L, bad)).as(String.valueOf(bad)).isInstanceOf(ApiException.class);
        }
        assertThat(keep).exists();
        assertThat(latest).exists();
    }
}
