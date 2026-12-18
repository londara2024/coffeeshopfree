"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { cn, ErrorBanner, Icon, type TelegramSettings } from "@mb/ui";
import { TelegramGlyph } from "@/components/Brand";
import { ButtonSpinner, FieldError } from "@/components/fields";
import { SuccessBanner } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { inputClass, inputErrorClass } from "@/lib/ui";
import { errorMessage, fieldErrors } from "@/lib/validation";

type Busy = "load" | "save" | "remove" | "link" | "verify" | "test" | null;

/** Same shape the backend accepts: "<bot id>:<secret>". */
const TOKEN_RE = /^\d{5,15}:[A-Za-z0-9_-]{30,64}$/;

const btnGhost =
  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-50";
const btnOutline =
  "inline-flex items-center gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60";
const stepNo =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-light-primary font-label text-label-md text-light-on-primary";

/**
 * Each shop connects its OWN Telegram bot (made with @BotFather):
 * 1. paste the bot token → the server checks it with Telegram and stores it encrypted;
 * 2. open the bot and press Start → "Check" links this owner's chat;
 * 3. new orders and password-reset codes then arrive from the shop's own bot.
 */
export function TelegramPanel() {
  const { api, refreshShop } = useShop();
  const [tg, setTg] = useState<TelegramSettings | null>(null);
  const [busy, setBusy] = useState<Busy>("load");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [awaitingStart, setAwaitingStart] = useState(false);

  const apply = useCallback(
    (next: TelegramSettings) => {
      setTg(next);
      // Keep shop.telegramLinked (used elsewhere in the app) in sync.
      void refreshShop().catch(() => undefined);
    },
    [refreshShop],
  );

  const load = useCallback(async () => {
    try {
      setTg(await api<TelegramSettings>("/shop/telegram"));
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy((b) => (b === "load" ? null : b));
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(kind: Exclude<Busy, null>, fn: () => Promise<void>) {
    setMsg(null);
    setBusy(kind);
    try {
      await fn();
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  async function saveBot() {
    const value = token.trim();
    if (!value) return setTokenError("សូមបញ្ចូល Bot Token");
    if (!TOKEN_RE.test(value)) return setTokenError("Bot Token មិនត្រឹមត្រូវ (ឧទាហរណ៍ 123456789:AAH...)");
    setTokenError(null);
    setMsg(null);
    setBusy("save");
    try {
      const next = await api<TelegramSettings>("/shop/telegram/bot", { method: "PUT", body: { botToken: value } });
      apply(next);
      setToken("");
      setShowToken(false);
      setEditing(false);
      setAwaitingStart(false);
      setMsg({ ok: true, text: `បានភ្ជាប់ Bot @${next.botUsername} · ជំហានបន្ទាប់៖ បើក Bot ហើយចុច Start` });
    } catch (err) {
      const f = fieldErrors(err);
      if (f.botToken) setTokenError(f.botToken);
      else setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  function onTokenKey(e: KeyboardEvent<HTMLInputElement>) {
    // The panel sits inside the settings <form>: Enter must save the bot, not the form.
    if (e.key === "Enter") {
      e.preventDefault();
      void saveBot();
    }
  }

  function removeBot() {
    if (!window.confirm("ដក Bot នេះចេញពីហាង? ហាងនឹងលែងទទួលការជូនដំណឹងតាម Telegram។")) return;
    void run("remove", async () => {
      await api<void>("/shop/telegram/bot", { method: "DELETE" });
      await load();
      void refreshShop().catch(() => undefined);
      setAwaitingStart(false);
      setMsg({ ok: true, text: "បានដក Bot ចេញ" });
    });
  }

  async function openBot() {
    setMsg(null);
    // Open the tab synchronously so popup blockers allow it, then point it at the bot link.
    const win = window.open("", "_blank");
    setBusy("link");
    try {
      const { url } = await api<{ url: string }>("/shop/telegram/link", { method: "POST" });
      if (win) {
        win.opener = null;
        win.location.href = url;
      } else {
        window.location.assign(url);
      }
      setAwaitingStart(true);
      setMsg({ ok: true, text: "ចុច Start ក្នុង Telegram រួចត្រឡប់មកចុច «ពិនិត្យការភ្ជាប់»" });
    } catch (err) {
      win?.close();
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  function verify() {
    void run("verify", async () => {
      const next = await api<TelegramSettings>("/shop/telegram/link/verify", { method: "POST" });
      apply(next);
      if (next.linked) {
        setAwaitingStart(false);
        setMsg({ ok: true, text: "បានភ្ជាប់ Telegram ដោយជោគជ័យ" });
      } else {
        setMsg({ ok: false, text: "មិនទាន់ភ្ជាប់នៅឡើយ · សូមចុច Start ក្នុង Bot ហើយព្យាយាមម្តងទៀត" });
      }
    });
  }

  function sendTest() {
    void run("test", async () => {
      await api<void>("/shop/telegram/test", { method: "POST" });
      setMsg({ ok: true, text: "បានផ្ញើសារសាកល្បងទៅ Telegram" });
    });
  }

  if (!tg) {
    return busy === "load" ? (
      <div className="flex items-center gap-2 text-light-on-surface-variant">
        <ButtonSpinner />
        <span className="font-body text-body-md">កំពុងផ្ទុក…</span>
      </div>
    ) : (
      <div className="flex flex-col items-start gap-3">
        {msg && <ErrorBanner>{msg.text}</ErrorBanner>}
        <button type="button" onClick={() => void load()} className={cn(btnGhost, "text-light-primary")}>
          <Icon name="refresh" className="text-[18px]" />
          <span>ព្យាយាមម្តងទៀត</span>
        </button>
      </div>
    );
  }

  const disabled = busy !== null;
  const showForm = !tg.ownBot || editing;

  return (
    <div className="flex flex-col gap-5">
      {/* Status */}
      {tg.linked ? (
        <div className="flex items-center gap-2.5 rounded-lg bg-success-container px-4 py-3">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-on-success-container" aria-hidden="true" />
          <p className="min-w-0 break-all font-label text-label-lg text-on-success-container">
            បានភ្ជាប់ជាមួយ Telegram
            {tg.linkedUsername && (
              <>
                : <span className="font-mono">{tg.linkedUsername}</span>
              </>
            )}
            {tg.activeBotUsername && (
              <>
                {" "}· តាម <span className="font-mono">@{tg.activeBotUsername}</span>
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-lg bg-light-surface-container px-4 py-3">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-light-outline" aria-hidden="true" />
          <p className="font-label text-label-lg text-light-on-surface-variant">
            មិនទាន់ភ្ជាប់ Telegram · ភ្ជាប់ដើម្បីទទួលការកុម្ម៉ង់ និងលេខកូដប្តូរពាក្យសម្ងាត់
          </p>
        </div>
      )}

      {/* Step 1 — the shop's own bot */}
      <div className="flex flex-col gap-3">
        <h3 className="flex items-center gap-2 font-title text-title-md text-light-on-surface">
          <span className={stepNo}>1</span>
          Bot របស់ហាង
        </h3>

        {tg.ownBot && !editing && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-light-outline-variant/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-telegram text-on-telegram">
                <TelegramGlyph />
              </span>
              <div className="min-w-0">
                <p className="truncate font-label text-label-lg text-light-on-surface">
                  {tg.botName ?? tg.botUsername}{" "}
                  <span className="font-mono text-light-on-surface-variant">@{tg.botUsername}</span>
                </p>
                <p className="font-mono text-body-sm text-light-on-surface-variant">Token ៖ {tg.tokenHint}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" disabled={disabled} onClick={() => setEditing(true)} className={cn(btnGhost, "text-light-primary")}>
                <Icon name="swap_horiz" className="text-[18px]" />
                <span>ប្តូរ Bot</span>
              </button>
              <button type="button" disabled={disabled} onClick={removeBot} className={cn(btnGhost, "text-light-error")}>
                {busy === "remove" ? <ButtonSpinner /> : <Icon name="delete" className="text-[18px]" />}
                <span>ដកចេញ</span>
              </button>
            </div>
          </div>
        )}

        {showForm && (
          <div className="flex flex-col gap-3 rounded-lg border border-light-outline-variant/70 p-4">
            {!tg.ownBot && tg.platformBotAvailable && tg.activeBotUsername && (
              <p className="flex items-start gap-1.5 font-body text-body-md text-light-on-surface-variant">
                <Icon name="info" className="mt-0.5 shrink-0 text-[18px] text-light-primary" />
                <span>
                  បច្ចុប្បន្នកំពុងប្រើ Bot រួមរបស់ប្រព័ន្ធ <span className="font-mono">@{tg.activeBotUsername}</span> ។
                  អ្នកអាចភ្ជាប់ Bot ផ្ទាល់ខ្លួនរបស់ហាងនៅខាងក្រោម។
                </span>
              </p>
            )}
            <ol className="flex list-decimal flex-col gap-1 pl-5 font-body text-body-md text-light-on-surface-variant">
              <li>
                បើក Telegram ហើយស្វែងរក{" "}
                <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="font-mono text-light-primary underline">
                  @BotFather
                </a>
              </li>
              <li>
                ផ្ញើ <span className="font-mono">/newbot</span> រួចដាក់ឈ្មោះ និង username (បញ្ចប់ដោយ <span className="font-mono">bot</span>)
              </li>
              <li>ចម្លង Token ដែល BotFather ផ្ញើមក ហើយបិទភ្ជាប់នៅទីនេះ</li>
            </ol>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tg-token" className="font-label text-label-lg text-light-on-surface">
                លេខកូដ Token របស់ Bot
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex flex-1 items-center">
                  <input
                    id="tg-token"
                    type={showToken ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="123456789:AAH…"
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      setTokenError(null);
                    }}
                    onKeyDown={onTokenKey}
                    aria-invalid={tokenError ? true : undefined}
                    aria-describedby={tokenError ? "tg-token-error" : undefined}
                    className={cn(inputClass, "w-full pr-10 font-mono", tokenError && inputErrorClass)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    aria-label="បង្ហាញ ឬលាក់ Token"
                    aria-pressed={showToken}
                    className="absolute right-3 inline-flex text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <Icon name={showToken ? "visibility_off" : "visibility"} className="text-[20px]" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void saveBot()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary px-4 py-2.5 font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary/90 disabled:opacity-60"
                >
                  {busy === "save" && <ButtonSpinner />}
                  <span>{tg.ownBot ? "ប្តូរ Bot" : "ភ្ជាប់ Bot"}</span>
                </button>
                {editing && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setEditing(false);
                      setToken("");
                      setTokenError(null);
                    }}
                    className={cn(btnGhost, "justify-center text-light-on-surface-variant")}
                  >
                    បោះបង់
                  </button>
                )}
              </div>
              <FieldError id="tg-token-error">{tokenError}</FieldError>
              <p className="flex items-start gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                <Icon name="lock" className="mt-0.5 shrink-0 text-[16px]" />
                <span>Token ត្រូវបានរក្សាទុកដោយការអ៊ិនគ្រីប ហើយមិនបង្ហាញម្តងទៀតទេ។ កុំចែករំលែក Token ជាមួយអ្នកដទៃ។</span>
              </p>
              {editing && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  ការប្តូរ Bot នឹងផ្តាច់ការភ្ជាប់ Telegram បច្ចុប្បន្ន · អ្នកត្រូវចុច Start ក្នុង Bot ថ្មីម្តងទៀត
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Step 2 — link the owner's chat */}
      {tg.activeBotUsername && (
        <div className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 font-title text-title-md text-light-on-surface">
            <span className={stepNo}>2</span>
            ភ្ជាប់ Telegram របស់អ្នក
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant">
            ចុច «បើក Bot» → ចុច <span className="font-mono">Start</span> ក្នុង Telegram → ត្រឡប់មកចុច «ពិនិត្យការភ្ជាប់»
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={disabled}
              onClick={() => void openBot()}
              className="inline-flex items-center gap-2 rounded-lg bg-telegram px-4 py-2.5 font-label text-label-lg text-on-telegram transition-opacity duration-state-change ease-state-change hover:opacity-95 disabled:opacity-60"
            >
              {busy === "link" ? <ButtonSpinner /> : <TelegramGlyph />}
              <span>{tg.linked ? "ភ្ជាប់ Telegram ឡើងវិញ" : `បើក @${tg.activeBotUsername}`}</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={verify}
              className={cn(btnOutline, awaitingStart && "border-light-primary text-light-primary")}
            >
              {busy === "verify" ? <ButtonSpinner /> : <Icon name="task_alt" className="text-[18px]" />}
              <span>ពិនិត្យការភ្ជាប់</span>
            </button>
            <button
              type="button"
              disabled={disabled || !tg.linked}
              onClick={sendTest}
              className={cn(btnGhost, "text-light-primary")}
            >
              {busy === "test" ? <ButtonSpinner /> : <Icon name="send" className="text-[18px]" />}
              <span>ផ្ញើសារសាកល្បង</span>
            </button>
          </div>
        </div>
      )}

      {msg && (msg.ok ? <SuccessBanner>{msg.text}</SuccessBanner> : <ErrorBanner>{msg.text}</ErrorBanner>)}
    </div>
  );
}
