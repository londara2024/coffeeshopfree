package com.morningbean.security;

import com.morningbean.common.Msg;
import com.morningbean.common.TooManyRequestsException;
import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Account lockout against password guessing: after {@link #MAX_FAILURES} wrong passwords for the
 * same account within {@link #WINDOW}, that account is locked for {@link #LOCK}, no matter which
 * IP address the attempts come from. Unknown accounts are tracked the same way, so the lock
 * reveals nothing about which phones / emails exist.
 */
@Component
public class LoginGuard {
    public static final int MAX_FAILURES = 5;
    public static final Duration WINDOW = Duration.ofMinutes(15);
    public static final Duration LOCK = Duration.ofMinutes(15);
    static final int MAX_KEYS = 200_000;

    private record State(int failures, long firstFailureMs, long lockedUntilMs) {}

    private final ConcurrentHashMap<String, State> states = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public LoginGuard() {
        this(Clock.systemUTC());
    }

    LoginGuard(Clock clock) {
        this.clock = clock;
    }

    /** Throws 429 ACCOUNT_LOCKED while the account is locked. Call before checking the password. */
    public void checkNotLocked(String account) {
        State s = states.get(account);
        long now = clock.millis();
        if (s != null && s.lockedUntilMs() > now) {
            long seconds = (s.lockedUntilMs() - now + 999) / 1000;
            long minutes = Math.max(1, (seconds + 59) / 60);
            throw new TooManyRequestsException("ACCOUNT_LOCKED", Msg.accountLocked(minutes), seconds);
        }
    }

    /** Records a wrong password; locks the account on the {@link #MAX_FAILURES}th failure. */
    public void onFailure(String account) {
        long now = clock.millis();
        if (states.size() >= MAX_KEYS) cleanup();
        states.compute(account, (k, s) -> {
            if (s == null || now - s.firstFailureMs() >= WINDOW.toMillis()) s = new State(0, now, 0);
            int failures = s.failures() + 1;
            long lockedUntil = failures >= MAX_FAILURES ? now + LOCK.toMillis() : s.lockedUntilMs();
            // after a lock the counter starts again
            return failures >= MAX_FAILURES ? new State(0, now, lockedUntil) : new State(failures, s.firstFailureMs(), lockedUntil);
        });
    }

    public void onSuccess(String account) {
        states.remove(account);
    }

    @Scheduled(fixedDelay = 60_000)
    void cleanup() {
        long now = clock.millis();
        states.entrySet().removeIf(e -> e.getValue().lockedUntilMs() <= now
                && now - e.getValue().firstFailureMs() >= WINDOW.toMillis());
        if (states.size() >= MAX_KEYS) states.clear();
    }
}
