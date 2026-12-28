package com.morningbean.shop.service;

import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.config.AppProperties;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Stores JPG/PNG images (max 2 MB) under {@code app.upload-dir}; served at {@code /uploads/**}. */
@Service
public class UploadService {
    private static final Logger log = LoggerFactory.getLogger(UploadService.class);
    public static final long MAX_BYTES = 2L * 1024 * 1024;
    /** Names storeImage() creates: 32 hex characters + .jpg/.png, after /uploads/. */
    private static final Pattern STORED_NAME = Pattern.compile("/uploads/([0-9a-f]{32}\\.(?:jpg|png))$");

    private final Path dir;
    private final String baseUrl;

    public UploadService(AppProperties props) {
        this.dir = Path.of(props.uploadDir()).toAbsolutePath().normalize();
        this.baseUrl = props.publicBase() + "/uploads/";
    }

    public enum ImageType {
        JPEG("jpg"), PNG("png");
        final String ext;

        ImageType(String ext) {
            this.ext = ext;
        }
    }

    /** @return the absolute public URL of the stored file */
    public String storeImage(MultipartFile file) {
        if (file == null || file.isEmpty()) throw ApiException.validation("file", Msg.FILE_REQUIRED);
        if (file.getSize() > MAX_BYTES) throw ApiException.validation("file", Msg.FILE_TOO_LARGE);
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        ImageType declared = switch (contentType) {
            case "image/jpeg", "image/jpg", "image/pjpeg" -> ImageType.JPEG;
            case "image/png" -> ImageType.PNG;
            default -> null;
        };
        if (declared == null) throw ApiException.validation("file", Msg.FILE_TYPE);

        byte[] head = new byte[8];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        ImageType actual = detect(head, read);
        if (actual != declared) throw ApiException.validation("file", Msg.FILE_TYPE);

        String name = UUID.randomUUID().toString().replace("-", "") + "." + actual.ext;
        try {
            Files.createDirectories(dir);
            Path target = dir.resolve(name).normalize();
            if (!target.startsWith(dir)) throw ApiException.validation("file", Msg.FILE_TYPE);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store upload", e);
        }
        return baseUrl + name;
    }

    /**
     * Deletes a file this service stored, given its URL (any host: the URL may have been saved under an
     * older PUBLIC_BASE_URL). Other URLs (external links) are ignored. Best effort: never throws.
     */
    public void deleteStored(String url) {
        if (url == null) return;
        Matcher m = STORED_NAME.matcher(url.trim());
        if (!m.find()) return;
        Path target = dir.resolve(m.group(1)).normalize();
        if (!target.startsWith(dir)) return;
        try {
            Files.deleteIfExists(target);
        } catch (IOException e) {
            log.warn("Could not delete upload {}: {}", target.getFileName(), e.toString());
        }
    }

    /** Detects JPEG ({@code FF D8 FF}) or PNG ({@code 89 50 4E 47 0D 0A 1A 0A}) by magic bytes. */
    public static ImageType detect(byte[] head, int len) {
        if (len >= 3 && (head[0] & 0xff) == 0xFF && (head[1] & 0xff) == 0xD8 && (head[2] & 0xff) == 0xFF) {
            return ImageType.JPEG;
        }
        int[] png = {0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        if (len >= 8) {
            for (int i = 0; i < 8; i++) {
                if ((head[i] & 0xff) != png[i]) return null;
            }
            return ImageType.PNG;
        }
        return null;
    }
}
