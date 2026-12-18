import type { ReactNode } from "react";
import { Icon } from "@mb/ui";

/** Full-page message: plain on mobile, a centered card on web (designs 7 / 8). */
export function StatusScreen({
  illustration,
  title,
  body,
  children,
}: {
  illustration: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface px-page-margin py-12 text-center md:p-8">
      <section className="flex w-full max-w-xs flex-col items-center gap-5 md:max-w-md md:rounded-2xl md:border md:border-light-outline-variant/60 md:bg-light-surface-container-lowest md:p-10 md:shadow-sm">
        <div className="flex h-36 w-36 items-center justify-center rounded-full bg-light-surface-container">{illustration}</div>
        <div className="flex flex-col gap-2">
          <h1 className="font-title text-title-lg text-balance text-light-on-surface">{title}</h1>
          {body && <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{body}</p>}
        </div>
        {children}
      </section>
    </main>
  );
}

function CupBase() {
  return (
    <>
      <ellipse cx="48" cy="78" rx="28" ry="5" fill="#E2D8D3" />
      <path
        d="M26 42H68V60C68 69.9411 59.9411 78 50 78H44C34.0589 78 26 69.9411 26 60V42Z"
        fill="#FFFFFF"
        stroke="#502C12"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M68 47H73C77.4183 47 81 50.5817 81 55C81 59.4183 77.4183 63 73 63H68"
        stroke="#502C12"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </>
  );
}

/** Coffee cup with a "បិទ" (closed) sign. */
export function ClosedIllustration() {
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" fill="none" aria-hidden="true">
      <CupBase />
      <ellipse cx="47" cy="42" rx="21" ry="4.5" fill="#6B4226" />
      <path d="M52 24L45 31M52 24L59 31" stroke="#71594B" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="52" cy="23.5" r="2" fill="#502C12" />
      <rect x="37" y="30" width="30" height="15" rx="4" fill="#FDDCCA" stroke="#502C12" strokeWidth="2" />
      <text
        x="52"
        y="40.5"
        textAnchor="middle"
        fontFamily="Battambang, sans-serif"
        fontSize="9"
        fontWeight="700"
        fill="#502C12"
      >
        បិទ
      </text>
    </svg>
  );
}

/** Empty coffee cup with a question mark. */
export function NotFoundIllustration() {
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" fill="none" aria-hidden="true">
      <CupBase />
      <ellipse cx="47" cy="42" rx="21" ry="4.5" fill="#F6ECE7" stroke="#502C12" strokeWidth="2" />
      <circle cx="47" cy="24" r="11" fill="#FDDCCA" stroke="#502C12" strokeWidth="2" />
      <path
        d="M44.5 21.5C44.5 19.9 45.7 18.8 47.2 18.8C48.7 18.8 49.8 19.8 49.8 21.2C49.8 22.3 49 22.9 48.1 23.5C47.4 24 47 24.5 47 25.4V26"
        stroke="#502C12"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="47" cy="28.8" r="1.2" fill="#502C12" />
    </svg>
  );
}

export function IconIllustration({ name }: { name: string }) {
  return <Icon name={name} className="text-[56px]! text-light-primary" />;
}

export function ShopNotFoundScreen() {
  return (
    <StatusScreen
      illustration={<NotFoundIllustration />}
      title="រកមិនឃើញហាងនេះទេ"
      body="សូមពិនិត្យអាសយដ្ឋានម្តងទៀត"
    />
  );
}

export function ShopClosedScreen() {
  return (
    <StatusScreen
      illustration={<ClosedIllustration />}
      title="ហាងនេះបានបិទជាបណ្តោះអាសន្ន"
      body="សូមទាក់ទងហាងដោយផ្ទាល់"
    />
  );
}

/** API unreachable / unexpected error, with a retry button. */
export function RetryScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <StatusScreen illustration={<IconIllustration name="wifi_off" />} title={message} body="សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3 font-label text-label-lg text-light-on-primary transition-transform duration-state-change ease-state-change hover:bg-light-primary-container active:scale-95"
      >
        <Icon name="refresh" className="text-[18px]!" />
        <span>ព្យាយាមម្តងទៀត</span>
      </button>
    </StatusScreen>
  );
}
