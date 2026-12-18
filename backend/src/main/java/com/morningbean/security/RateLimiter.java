package com.morningbean.security;

import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * In-memory fixed-window counter: at most {@code limit} hits per {@code window} for one key
 * (for example "login:203.0.113.7"). Good for a single API instance; with several instances
 * behind a load balancer, move the counters to Redis.
 */
@Component
public class RateLimiter {
    /** Hard cap so a flood of random keys can't exhaust memory. */
    static final int MAX_KEYS = 200_000;

    private record Window(long startMs, long lengthMs, AtomicInteger hits) {
        boolean expired(long now) {
            return now - startMs >= lengthMs;
        }
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public RateLimiter() {
        this(Clock.systemUTC());
    }

    RateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Counts one hit. Returns 0 when allowed, otherwise the seconds until the window resets. */
    public long hit(String key, int limit, Duration window) {
        long now = clock.millis();
        if (windows.size() >= MAX_KEYS) cleanup();
        Window w = windows.compute(key, (k, old) ->
                old == null || old.expired(now) ? new Window(now, window.toMillis(), new AtomicInteger()) : old);
        if (w.hits().incrementAndGet() <= limit) return 0;
        return Math.max(1, (w.startMs() + w.lengthMs() - now + 999) / 1000);
    }

    /** Forget a key (e.g. after a successful action). */
    public void reset(String key) {
        windows.remove(key);
    }

    @Scheduled(fixedDelay = 60_000)
    void cleanup() {
        long now = clock.millis();
        windows.entrySet().removeIf(e -> e.getValue().expired(now));
        if (windows.size() >= MAX_KEYS) windows.clear(); // still flooded: fail open rather than run out of memory
    }

    int size() {
        return windows.size();
    }
}
