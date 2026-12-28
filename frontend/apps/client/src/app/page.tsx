import { Icon } from "@mb/ui";
import Link from "next/link";

// Read APP_ENV on each request (not at build time), so one image works for dev and production.
export const dynamic = "force-dynamic";

/** The demo shop (MorningBean) only exists with dev seed data: show its button only in dev. */
function isDev() {
  const env = process.env.APP_ENV;
  return env ? env === "dev" : process.env.NODE_ENV === "development";
}

/**
 * The shop owner app. In Docker it sits behind the same address at /shop (a separate Next.js app,
 * so plain <a> links, not <Link>); with npm run dev set NEXT_PUBLIC_SHOP_APP_URL=http://localhost:3001/shop.
 */
const SHOP_APP_URL = (process.env.NEXT_PUBLIC_SHOP_APP_URL || "/shop").replace(/\/+$/, "");

export default function HomePage() {
  const showDemo = isDev();
  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface px-page-margin py-12 md:p-8">
      <section className="flex w-full max-w-sm flex-col items-center gap-5 text-center md:max-w-md md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-10 md:shadow-sm">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-light-primary text-light-on-primary shadow-sm">
          <Icon name="local_cafe" className="text-[48px]!" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-display-lg-mobile text-light-on-surface md:text-display-lg">Morning Bean</h1>
          <p className="font-title text-title-md text-light-primary">ម៉ឺនុយឌីជីថលសម្រាប់ហាងកាហ្វេ</p>
        </div>
        <ul className="flex w-full flex-col gap-3 text-left">
          {[
            { icon: "qr_code_scanner", text: "ស្កេន QR កូដនៅលើតុ ដើម្បីបើកម៉ឺនុយរបស់ហាង" },
            { icon: "local_cafe", text: "ជ្រើសរើសភេសជ្ជៈ ទំហំ កម្រិតស្ករ និងបន្ថែម" },
            { icon: "send", text: "ផ្ញើការកុម្ម៉ង់ ហើយហាងនឹងរៀបចំឲ្យអ្នកភ្លាមៗ" },
          ].map((s) => (
            <li
              key={s.icon}
              className="flex items-center gap-3 rounded-lg border border-light-outline-variant/50 bg-light-surface-container-lowest p-3 md:bg-light-surface-container-low"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-surface-container text-light-primary">
                <Icon name={s.icon} className="text-[20px]!" />
              </span>
              <span className="font-body text-body-md text-light-on-surface">{s.text}</span>
            </li>
          ))}
        </ul>
        {showDemo && (
          <Link
            href="/morningbean"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-6 py-3.5 font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
          >
            <span>មើលម៉ឺនុយសាកល្បង</span>
            <Icon name="arrow_forward" className="text-[18px]!" />
          </Link>
        )}

        <div className="flex w-full items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-light-outline-variant/60" />
          <span className="font-label text-label-md text-light-on-surface-variant">សម្រាប់ម្ចាស់ហាង</span>
          <span className="h-px flex-1 bg-light-outline-variant/60" />
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          <a
            href={`${SHOP_APP_URL}/register`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 font-label text-label-lg text-light-on-primary shadow-sm transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99]"
          >
            <Icon name="storefront" className="text-[20px]!" />
            <span>បង្កើតហាងរបស់អ្នក</span>
          </a>
          <p className="font-body text-body-md text-light-on-surface-variant">
            មានគណនីរួចហើយ?{" "}
            <a href={`${SHOP_APP_URL}/login`} className="font-label text-light-primary hover:underline">
              ចូលគណនី
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
