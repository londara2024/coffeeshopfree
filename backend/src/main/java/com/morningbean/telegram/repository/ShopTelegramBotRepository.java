package com.morningbean.telegram.repository;

import com.morningbean.domain.ShopTelegramBot;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShopTelegramBotRepository extends JpaRepository<ShopTelegramBot, Long> {
    /** A bot can belong to one shop only (unique bot_id). */
    Optional<ShopTelegramBot> findByBotId(Long botId);
}
