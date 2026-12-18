package com.morningbean.telegram.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.morningbean.config.AppProperties;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Low-level Telegram Bot API client ({@code https://api.telegram.org/bot<token>/<method>}).
 * <p>Every call takes the bot token explicitly, because each shop owner uses their own bot
 * (see {@link ShopTelegramService}). The optional platform bot from {@code TELEGRAM_BOT_TOKEN}
 * is still supported as a fallback. Bot tokens never appear in log lines.
 */
@Service
public class TelegramService {
    private static final Logger log = LoggerFactory.getLogger(TelegramService.class);

    /** Result of {@code getMe}. */
    public record BotInfo(long id, String username, String firstName) {}

    /** Why a Telegram call failed. */
    public static class TelegramException extends RuntimeException {
        public enum Kind { INVALID_TOKEN, CONFLICT, UNREACHABLE }

        private final Kind kind;

        TelegramException(Kind kind, String message) {
            super(message);
            this.kind = kind;
        }

        public Kind kind() { return kind; }
    }

    /** Characters a Bot API token may contain; anything else must never reach the URL path. */
    static final Pattern SAFE_TOKEN = Pattern.compile("^[0-9]{1,20}:[A-Za-z0-9_-]{1,100}$");

    private final RestClient client;
    private final AppProperties props;

    public TelegramService(@Qualifier("telegramRestClient") RestClient client, AppProperties props) {
        this.client = client;
        this.props = props;
    }

    // ---------------------------------------------------------------- platform bot (optional fallback)

    /** True when the optional platform bot ({@code TELEGRAM_BOT_TOKEN}) is configured. */
    public boolean isEnabled() {
        String token = props.telegram().botToken();
        return token != null && !token.isBlank();
    }

    String platformToken() {
        return props.telegram().botToken();
    }

    public String botUsername() {
        String u = props.telegram().botUsername();
        return u != null && u.startsWith("@") ? u.substring(1) : u;
    }

    /** Sends with the platform bot (used by the platform webhook). Never throws. */
    public Optional<String> sendMessage(String chatId, String text) {
        if (!isEnabled()) {
            log.info("[telegram platform bot not configured] message to chat {}:\n{}", chatId, text);
            return Optional.empty();
        }
        return sendMessage(platformToken(), chatId, text);
    }

    // ---------------------------------------------------------------- any bot

    /**
     * Sends a plain-text message with the given bot. Never throws: failures are logged.
     *
     * @return Telegram's message id when the message was delivered
     */
    public Optional<String> sendMessage(String token, String chatId, String text) {
        if (chatId == null || chatId.isBlank()) {
            log.warn("Telegram message skipped: no chat id");
            return Optional.empty();
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("chat_id", chatId);
            body.put("text", text);
            body.put("disable_web_page_preview", true);
            JsonNode res = call(token, "sendMessage", body);
            JsonNode id = res.path("result").path("message_id");
            return id.isMissingNode() ? Optional.empty() : Optional.of(id.asText());
        } catch (TelegramException e) {
            log.warn("Telegram sendMessage to chat {} failed: {}", chatId, e.getMessage());
            return Optional.empty();
        }
    }

    /** Checks a token. @throws TelegramException INVALID_TOKEN or UNREACHABLE */
    public BotInfo getMe(String token) {
        JsonNode r = call(token, "getMe", Map.of()).path("result");
        return new BotInfo(r.path("id").asLong(), r.path("username").asText(""), r.path("first_name").asText(""));
    }

    /** Removes a webhook so {@code getUpdates} can be used. Never throws. */
    public void deleteWebhook(String token) {
        try {
            call(token, "deleteWebhook", Map.of("drop_pending_updates", false));
        } catch (TelegramException e) {
            log.warn("Telegram deleteWebhook failed: {}", e.getMessage());
        }
    }

    /**
     * Reads pending updates (messages sent to the bot in the last 24 h that were not confirmed yet).
     * Pass {@code offset = lastUpdateId + 1} to confirm earlier ones.
     *
     * @throws TelegramException CONFLICT when a webhook is set, INVALID_TOKEN, UNREACHABLE
     */
    public List<JsonNode> getUpdates(String token, Long offset) {
        Map<String, Object> body = new LinkedHashMap<>();
        if (offset != null) body.put("offset", offset);
        body.put("timeout", 0);
        body.put("allowed_updates", List.of("message", "edited_message"));
        List<JsonNode> out = new ArrayList<>();
        call(token, "getUpdates", body).path("result").forEach(out::add);
        return out;
    }

    // ---------------------------------------------------------------- internals

    private JsonNode call(String token, String method, Map<String, ?> body) {
        if (token == null || !SAFE_TOKEN.matcher(token).matches())
            throw new TelegramException(TelegramException.Kind.INVALID_TOKEN, "missing or malformed bot token");
        try {
            // Token is inlined (not a {variable}) so the ':' stays literal: /bot123:ABC/getMe.
            // As a URI variable Spring would encode it to %3A. SAFE_TOKEN keeps the path injection-free.
            JsonNode res = client.post()
                    .uri("/bot" + token + "/" + method)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            if (res == null || !res.path("ok").asBoolean(false)) {
                throw new TelegramException(TelegramException.Kind.UNREACHABLE, method + " returned not ok: " + safe(String.valueOf(res), token));
            }
            return res;
        } catch (RestClientResponseException e) {
            int status = e.getStatusCode().value();
            String msg = method + " → HTTP " + status + " " + safe(e.getResponseBodyAsString(), token);
            if (status == 401 || status == 404) throw new TelegramException(TelegramException.Kind.INVALID_TOKEN, msg);
            if (status == 409) throw new TelegramException(TelegramException.Kind.CONFLICT, msg);
            throw new TelegramException(TelegramException.Kind.UNREACHABLE, msg);
        } catch (TelegramException e) {
            throw e;
        } catch (Exception e) {
            // e.g. ResourceAccessException – its message contains the full URL, which contains the token
            throw new TelegramException(TelegramException.Kind.UNREACHABLE, method + " failed: " + safe(String.valueOf(e.getMessage()), token));
        }
    }

    /** Hides the bot token if it appears in a message. */
    static String safe(String message, String token) {
        if (message == null) return "";
        return token == null || token.isBlank() ? message : message.replace(token, "<bot-token>");
    }
}
