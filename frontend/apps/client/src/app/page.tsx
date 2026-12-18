import { Icon } from "@mb/ui";
import Link from "next/link";

export default function HomePage() {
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
        <Link
          href="/morningbean"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 font-label text-label-lg text-light-on-primary shadow-sm transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-[0.99]"
        >
          <span>មើលម៉ឺនុយសាកល្បង</span>
          <Icon name="arrow_forward" className="text-[18px]!" />
        </Link>
      </section>
    </main>
  );
}
