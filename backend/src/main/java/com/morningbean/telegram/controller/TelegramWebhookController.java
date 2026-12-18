package com.morningbean.telegram.controller;

import com.morningbean.telegram.service.TelegramMessages;
import com.morningbean.telegram.service.TelegramService;
import com.fasterxml.jackson.databind.JsonNode;
import com.morningbean.common.ApiException;
import com.morningbean.common.Msg;
import com.morningbean.config.AppProperties;
import com.morningbean.domain.Shop;
import com.morningbean.shop.repository.ShopRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** {@code POST /api/telegram/webhook/{secret}}: handles {@code /start <linkToken>} to link a shop's chat. */
@RestController
@RequestMapping("/api/telegram/webhook")
public class TelegramWebhookController {
    private static final Logger log = LoggerFactory.getLogger(TelegramWebhookController.class);

    private final AppProperties props;
    private final ShopRepository shops;
    private final TelegramService telegram;

    public TelegramWebhookController(AppProperties props, ShopRepository shops, TelegramService telegram) {
        this.props = props;
        this.shops = shops;
        this.telegram = telegram;
    }

    @PostMapping("/{secret}")
    @Transactional
    public ResponseEntity<Void> webhook(@PathVariable String secret, @RequestBody(required = false) JsonNode update) {
        String expected = props.telegram().webhookSecret();
        if (expected == null || expected.isBlank()
                || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), secret.getBytes(StandardCharsets.UTF_8))) {
            throw ApiException.notFound(Msg.NOT_FOUND);
        }
        if (update == null) return ResponseEntity.ok().build();

        JsonNode message = update.has("message") ? update.get("message") : update.path("edited_message");
        String text = message.path("text").asText("").trim();
        JsonNode chatIdNode = message.path("chat").path("id");
        if (chatIdNode.isMissingNode() || !text.startsWith("/start")) {
            return ResponseEntity.ok().build();
        }
        String chatId = chatIdNode.asText();
        String[] parts = text.split("\\s+", 2);
        String token = parts.length > 1 ? parts[1].trim() : "";
        if (token.isEmpty()) {
            telegram.sendMessage(chatId, TelegramMessages.welcome());
            return ResponseEntity.ok().build();
        }

        Optional<Shop> found = shops.findByTelegramLinkToken(token).filter(s -> s.getDeletedAt() == null);
        if (found.isEmpty()) {
            telegram.sendMessage(chatId, TelegramMessages.linkInvalid());
            return ResponseEntity.ok().build();
        }
        Shop shop = found.get();
        String username = message.path("from").path("username").asText(message.path("chat").path("username").asText(""));
        shop.setTelegramChatId(chatId);
        shop.setTelegramUsername(username.isBlank() ? null : "@" + username);
        shop.setTelegramLinkedAt(Instant.now());
        shop.setTelegramLinkToken(null);
        log.info("Telegram chat {} linked to shop {} ({})", chatId, shop.getId(), shop.getSlug());
        telegram.sendMessage(chatId, TelegramMessages.linked(shop.getName()));
        return ResponseEntity.ok().build();
    }
}
