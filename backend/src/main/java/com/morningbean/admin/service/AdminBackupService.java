package com.morningbean.admin.service;

import com.morningbean.admin.dto.AdminDtos;
import com.morningbean.admin.repository.AdminActivityLogRepository;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.Msg;
import com.morningbean.config.BackupProperties;
import com.morningbean.domain.AdminActivityLog;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin "Backup" page. The db-backup container writes {@code morning_bean_YYYYMMDD_HHMMSS.sql.gz}
 * files into the shared backup folder (nightly, and on request). This service lists and serves them,
 * and asks for a new one by writing the request time into {@code requests/latest}: db-backup makes a
 * backup whenever that value changes (within about 5 seconds).
 */
@Service
public class AdminBackupService {
    /** Only files db-backup creates can be listed or downloaded (no path tricks). */
    static final Pattern BACKUP_NAME = Pattern.compile("^morning_bean_\\d{8}_\\d{6}\\.sql\\.gz$");
    private static final long SETTINGS_TARGET_ID = 0L;

    private final Path dir;
    private final AdminActivityLogRepository logs;

    public AdminBackupService(BackupProperties props, AdminActivityLogRepository logs) {
        String d = props.dir() == null ? "" : props.dir().trim();
        this.dir = d.isEmpty() ? null : Path.of(d).toAbsolutePath().normalize();
        this.logs = logs;
    }

    /** Newest first. {@code available} is false when the backup folder (db-backup) isn't set up. */
    public AdminDtos.BackupList list() {
        if (!available()) return new AdminDtos.BackupList(false, List.of(), null);
        List<AdminDtos.BackupFile> items = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path p : (Iterable<Path>) files::iterator) {
                String name = p.getFileName().toString();
                if (!BACKUP_NAME.matcher(name).matches() || !Files.isRegularFile(p)) continue;
                BasicFileAttributes a = Files.readAttributes(p, BasicFileAttributes.class);
                items.add(new AdminDtos.BackupFile(name, a.size(), AppTime.toOffset(a.lastModifiedTime().toInstant())));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        items.sort(Comparator.comparing(AdminDtos.BackupFile::name).reversed());
        return new AdminDtos.BackupList(true, items, lastRequest());
    }

    /** Asks db-backup for a backup now. */
    @Transactional
    public AdminDtos.BackupList requestBackup(long adminId) {
        if (!available()) throw unavailable();
        Instant now = Instant.now();
        try {
            Files.writeString(requestFile(), now.toString(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw unavailable();
        }
        logs.save(new AdminActivityLog(adminId, "backup.request", "backup", SETTINGS_TARGET_ID, Map.of("at", now.toString())));
        return list();
    }

    /** The backup file to download; 404 for anything that isn't an existing backup. */
    @Transactional
    public Path file(long adminId, String name) {
        if (!available() || name == null || !BACKUP_NAME.matcher(name).matches()) throw notFound();
        Path p = dir.resolve(name).normalize();
        if (!p.startsWith(dir) || !Files.isRegularFile(p)) throw notFound();
        logs.save(new AdminActivityLog(adminId, "backup.download", "backup", SETTINGS_TARGET_ID, Map.of("file", name)));
        return p;
    }

    /**
     * Deletes one backup file for good; 404 for anything that isn't an existing backup.
     * Logged as backup.delete. The db-backup container makes /backups writable for the API's user.
     */
    @Transactional
    public void delete(long adminId, String name) {
        if (!available() || name == null || !BACKUP_NAME.matcher(name).matches()) throw notFound();
        Path p = dir.resolve(name).normalize();
        if (!p.startsWith(dir) || !Files.isRegularFile(p)) throw notFound();
        try {
            Files.delete(p);
        } catch (java.nio.file.NoSuchFileException e) {
            throw notFound();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "BACKUP_DELETE_FAILED", Msg.BACKUP_DELETE_FAILED);
        }
        logs.save(new AdminActivityLog(adminId, "backup.delete", "backup", SETTINGS_TARGET_ID, Map.of("file", name)));
    }

    private boolean available() {
        return dir != null && Files.isDirectory(dir.resolve("requests"));
    }

    private Path requestFile() {
        return dir.resolve("requests").resolve("latest");
    }

    private java.time.OffsetDateTime lastRequest() {
        try {
            String v = Files.readString(requestFile(), StandardCharsets.UTF_8).trim();
            return v.isEmpty() ? null : AppTime.toOffset(Instant.parse(v));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "BACKUP_UNAVAILABLE", Msg.BACKUP_UNAVAILABLE);
    }

    private static ApiException notFound() {
        return ApiException.notFound(Msg.BACKUP_NOT_FOUND);
    }
}
