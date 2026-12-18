package com.morningbean.telegram.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.morningbean.common.ApiException;
import com.morningbean.common.AppTime;
import com.morningbean.common.InputRules;
import com.morningbean.common.Msg;
import com.morningbean.common.SecretCipher;
import com.morningbean.domain.Shop;
import com.morningbean.domain.ShopTelegramBot;
import com.morningbean.shop.repository.ShopRepository;
import com.morningbean.telegram.repository.ShopTelegramBotRepository;
import com.morningbean.shop.dto.ShopDtos;
import com.morningbean.telegram.service.TelegramService.TelegramException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Each shop owner connects their OWN Telegram bot (SaaS: one bot per client).
 *
 * <ol>
 *   <li>The owner creates a bot with @BotFather and pastes its token in Settings → {@link #saveBot}.
 *       The token is checked with {@code getMe} (the username is read from Telegram) and stored encrypted.</li>
 *   <li>{@link #createLink} returns {@code t.me/<bot>?start=<one-time token>}; the owner presses Start.</li>
 *   <li>{@link #verifyLink} reads the bot's updates ({@code getUpdates}) and saves the owner's chat id.
 *       No public webhook is needed, so this also works on a local computer.</li>
 * </ol>
 * All shop messages (new orders, reset codes, tests) are then sent with that shop's bot. Shops without
 * their own bot fall back to the optional platform bot ({@code TELEGRAM_BOT_TOKEN}).
 */
@Service
public class ShopTelegramService {
    private static final Logger log = LoggerFactory.getLogger(ShopTelegramService.class);

    /** Bot token shape from @BotFather: {@code <bot id>:<secret>}. */
    static final Pattern TOKEN = Pattern.compile("^\\d{5,15}:[A-Za-z0-9_-]{30,64}$");

    /** The bot used for one shop. */
    public record Bot(String token, String username, boolean own) {}

    private final ShopRepository shops;
    private final ShopTelegramBotRepository bots;
    private final TelegramService telegram;
    private final SecretCipher cipher;

    public ShopTelegramService(ShopRepository shops, ShopTelegramBotRepository bots, TelegramService telegram,
                               SecretCipher cipher) {
        this.shops = shops;
        this.bots = bots;
        this.telegram = telegram;
        this.cipher = cipher;
    }

    // ---------------------------------------------------------------- sending (used by orders, reset codes)

    /** The shop's own bot, else the platform bot, else empty. */
    @Transactional(readOnly = true)
    public Optional<Bot> botFor(long shopId) {
        Optional<ShopTelegramBot> own = bots.findById(shopId);
        if (own.isPresent()) {
            try {
                return Optional.of(new Bot(cipher.decrypt(own.get().getTokenCipher()), own.get().getBotUsername(), true));
            } catch (IllegalStateException e) {
                log.error("Shop {}: cannot decrypt its Telegram bot token ({}). Ask the owner to save the token again.",
                        shopId, e.getMessage());
                return Optional.empty();
            }
        }
        return telegram.isEnabled() ? Optional.of(new Bot(telegram.platformToken(), telegram.botUsername(), false)) : Optional.empty();
    }

    /** Sends a message to the shop owner's linked chat. Never throws. */
    @Transactional(readOnly = true)
    public Optional<String> send(Shop shop, String text) {
        if (!shop.isTelegramLinked()) {
            log.info("Shop {} has no Telegram chat linked; message not sent", shop.getSlug());
            return Optional.empty();
        }
        Optional<Bot> bot = botFor(shop.getId());
        if (bot.isEmpty()) {
            log.info("[telegram not configured] message for shop {}:\n{}", shop.getSlug(), text);
            return Optional.empty();
        }
        return telegram.sendMessage(bot.get().token(), shop.getTelegramChatId(), text);
    }

    // ---------------------------------------------------------------- settings page

    @Transactional(readOnly = true)
    public ShopDtos.TelegramSettings settings(long shopId) {
        return toSettings(requireShop(shopId), bots.findById(shopId).orElse(null));
    }

    /** Connects (or replaces) the shop's own bot. */
    @Transactional
    public ShopDtos.TelegramSettings saveBot(long shopId, String rawToken) {
        Shop shop = requireShop(shopId);
        String token = rawToken == null ? "" : rawToken.trim();
        if (!TOKEN.matcher(token).matches()) throw ApiException.validation("botToken", Msg.TELEGRAM_TOKEN_FORMAT);

        TelegramService.BotInfo info;
        try {
            info = telegram.getMe(token);
        } catch (TelegramException e) {
            if (e.kind() == TelegramException.Kind.INVALID_TOKEN) throw ApiException.validation("botToken", Msg.TELEGRAM_TOKEN_INVALID);
            log.warn("Shop {}: Telegram getMe failed: {}", shop.getSlug(), e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_UNREACHABLE", Msg.TELEGRAM_UNREACHABLE);
        }
        bots.findByBotId(info.id())
                .filter(other -> !other.getShopId().equals(shopId))
                .ifPresent(other -> { throw ApiException.conflict("botToken", Msg.TELEGRAM_BOT_TAKEN); });

        // Linking uses getUpdates, which only works when the bot has no webhook.
        telegram.deleteWebhook(token);

        ShopTelegramBot bot = bots.findById(shopId).orElse(null);
        boolean newBot = bot == null || !bot.getBotId().equals(info.id());
        if (bot == null) {
            bot = new ShopTelegramBot();
            bot.setShopId(shopId);
        }
        bot.setBotId(info.id());
        bot.setBotUsername(info.username());
        bot.setBotName(InputRules.trimToNull(info.firstName()));
        bot.setTokenCipher(cipher.encrypt(token));
        bot.setTokenHint(hint(token));
        bots.save(bot);
        if (newBot) clearLink(shop); // the owner must press Start in the new bot
        log.info("Shop {} connected Telegram bot @{}", shop.getSlug(), info.username());
        return toSettings(shop, bot);
    }

    @Transactional
    public ShopDtos.TelegramSettings removeBot(long shopId) {
        Shop shop = requireShop(shopId);
        bots.findById(shopId).ifPresent(b -> {
            bots.delete(b);
            clearLink(shop);
            log.info("Shop {} removed its Telegram bot @{}", shop.getSlug(), b.getBotUsername());
        });
        return toSettings(shop, null);
    }

    /** One-time {@code t.me} link; the owner opens it and presses Start. */
    @Transactional
    public ShopDtos.UrlResponse createLink(long shopId) {
        Shop shop = requireShop(shopId);
        Bot bot = botFor(shopId).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_BOT_NOT_SET", Msg.TELEGRAM_BOT_NOT_SET));
        String token = InputRules.randomHex(16);
        shop.setTelegramLinkToken(token);
        return new ShopDtos.UrlResponse("https://t.me/" + bot.username() + "?start=" + token);
    }

    /**
     * After the owner pressed Start: finds {@code /start <link token>} in the shop bot's updates and saves the chat.
     * For the platform bot the webhook does the linking, so this only returns the current status.
     */
    @Transactional
    public ShopDtos.TelegramSettings verifyLink(long shopId) {
        Shop shop = requireShop(shopId);
        ShopTelegramBot own = bots.findById(shopId).orElse(null);
        if (own == null) {
            if (botFor(shopId).isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_BOT_NOT_SET", Msg.TELEGRAM_BOT_NOT_SET);
            return toSettings(shop, null);
        }
        String linkToken = shop.getTelegramLinkToken();
        if (linkToken == null) {
            if (shop.isTelegramLinked()) return toSettings(shop, own);
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_LINK_FIRST", Msg.TELEGRAM_LINK_FIRST);
        }
        String token = decrypt(own);
        List<JsonNode> updates = readUpdates(token, shop);

        long maxUpdateId = -1;
        JsonNode match = null;
        for (JsonNode u : updates) {
            maxUpdateId = Math.max(maxUpdateId, u.path("update_id").asLong(-1));
            JsonNode m = u.has("message") ? u.get("message") : u.path("edited_message");
            String text = m.path("text").asText("").trim();
            String[] parts = text.split("\\s+", 2);
            if (parts.length == 2 && parts[0].startsWith("/start") && parts[1].trim().equals(linkToken)) match = m;
        }
        if (maxUpdateId >= 0) {
            try {
                telegram.getUpdates(token, maxUpdateId + 1); // confirm, so they are not read again
            } catch (TelegramException e) {
                log.debug("Confirming Telegram updates failed: {}", e.getMessage());
            }
        }
        if (match == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_START_NOT_FOUND", Msg.TELEGRAM_START_NOT_FOUND);
        }
        String chatId = match.path("chat").path("id").asText();
        String username = match.path("from").path("username").asText(match.path("chat").path("username").asText(""));
        shop.setTelegramChatId(chatId);
        shop.setTelegramUsername(username.isBlank() ? null : "@" + username);
        shop.setTelegramLinkedAt(Instant.now());
        shop.setTelegramLinkToken(null);
        telegram.sendMessage(token, chatId, TelegramMessages.linked(shop.getName()));
        log.info("Shop {}: Telegram chat linked through its own bot @{}", shop.getSlug(), own.getBotUsername());
        return toSettings(shop, own);
    }

    @Transactional(readOnly = true)
    public void sendTest(long shopId) {
        Shop shop = requireShop(shopId);
        if (!shop.isTelegramLinked()) throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_NOT_LINKED", Msg.TELEGRAM_NOT_LINKED);
        Bot bot = botFor(shopId).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_BOT_NOT_SET", Msg.TELEGRAM_BOT_NOT_SET));
        if (telegram.sendMessage(bot.token(), shop.getTelegramChatId(), TelegramMessages.test(shop.getName())).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_SEND_FAILED", Msg.TELEGRAM_SEND_FAILED);
        }
    }

    // ---------------------------------------------------------------- helpers

    private List<JsonNode> readUpdates(String token, Shop shop) {
        try {
            return telegram.getUpdates(token, null);
        } catch (TelegramException e) {
            if (e.kind() == TelegramException.Kind.CONFLICT) { // a webhook was set on the bot elsewhere
                telegram.deleteWebhook(token);
                try {
                    return telegram.getUpdates(token, null);
                } catch (TelegramException again) {
                    e = again;
                }
            }
            log.warn("Shop {}: Telegram getUpdates failed: {}", shop.getSlug(), e.getMessage());
            if (e.kind() == TelegramException.Kind.INVALID_TOKEN) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_TOKEN_INVALID", Msg.TELEGRAM_TOKEN_INVALID);
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_UNREACHABLE", Msg.TELEGRAM_UNREACHABLE);
        }
    }

    private String decrypt(ShopTelegramBot bot) {
        try {
            return cipher.decrypt(bot.getTokenCipher());
        } catch (IllegalStateException e) {
            log.error("Shop {}: cannot decrypt its Telegram bot token: {}", bot.getShopId(), e.getMessage());
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_TOKEN_INVALID", Msg.TELEGRAM_TOKEN_INVALID);
        }
    }

    private static void clearLink(Shop shop) {
        shop.setTelegramChatId(null);
        shop.setTelegramUsername(null);
        shop.setTelegramLinkedAt(null);
        shop.setTelegramLinkToken(null);
    }

    /** {@code 123456789:AAH…wxyz} */
    static String hint(String token) {
        int colon = token.indexOf(':');
        String id = colon > 0 ? token.substring(0, colon) : "";
        String tail = token.length() > 4 ? token.substring(token.length() - 4) : "";
        return id + ":…" + tail;
    }

    private ShopDtos.TelegramSettings toSettings(Shop shop, ShopTelegramBot own) {
        boolean platform = telegram.isEnabled();
        String active = own != null ? own.getBotUsername() : (platform ? telegram.botUsername() : null);
        return new ShopDtos.TelegramSettings(
                own != null, own == null ? null : own.getBotUsername(), own == null ? null : own.getBotName(),
                own == null ? null : own.getTokenHint(), platform, active,
                shop.isTelegramLinked(), shop.getTelegramUsername(), AppTime.toOffset(shop.getTelegramLinkedAt()));
    }

    private Shop requireShop(long shopId) {
        return shops.findByIdAndDeletedAtIsNull(shopId).orElseThrow(() -> ApiException.notFound(Msg.SHOP_NOT_FOUND));
    }
}
