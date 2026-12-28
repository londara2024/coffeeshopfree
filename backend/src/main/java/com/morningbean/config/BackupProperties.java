package com.morningbean.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param dir BACKUP_DIR: folder shared with the db-backup container (Docker: /backups). Empty = the admin
 *            Backup page is not available (e.g. running the API without Docker).
 */
@ConfigurationProperties(prefix = "app.backup")
public record BackupProperties(@DefaultValue("") String dir) {}
