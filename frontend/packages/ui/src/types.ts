// TypeScript mirror of docs/API.md — keep both in sync.

export type PlanStatus = "FREE" | "PAID" | "CLOSED";
export type ClosedReason = "EXPIRED" | "ADMIN";
export type Size = "S" | "M" | "L" | "ONE";
export type OrderType = "DINE_IN" | "TAKEAWAY";
export type PaymentMethod = "CASH" | "KHQR";
export type OrderStatus = "NEW" | "PREPARING" | "COMPLETED" | "CANCELLED";
export type PaymentQrType = "KHQR" | "ABA";
export type SubscriptionPaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type SubscriptionMethod = "KHQR_BAKONG" | "ABA" | "CASH" | "OTHER";

export interface ApiErrorBody {
  error: string;
  message: string;
  fields?: Record<string, string>;
}

// ---------- products ----------
export interface ProductSize {
  size: Size;
  priceUsd: number;
  priceKhr: number;
  isDefault: boolean;
}
export interface ProductAddon {
  id: number;
  name: string;
  priceUsd: number;
  priceKhr: number;
}
export interface PublicProduct {
  id: number;
  categoryId: number | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  hasSugarLevel: boolean;
  outOfStock: boolean;
  sizes: ProductSize[];
  addons: ProductAddon[];
}
export interface ShopProduct extends PublicProduct {
  visible: boolean;
  categoryName: string | null;
  sortOrder: number;
}
export interface ProductRequest {
  name: string;
  categoryId: number | null;
  description: string | null;
  imageUrl: string | null;
  hasSugarLevel: boolean;
  visible: boolean;
  outOfStock: boolean;
  sizes: ProductSize[];
  addons: { name: string; priceUsd: number; priceKhr: number }[];
}

/** GET /public/products and /public/products/{id} (no login) */
export interface PublicProductItem {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  hasSugarLevel: boolean;
  outOfStock: boolean;
  categoryId: number | null;
  categoryName: string | null;
  shopId: number;
  shopName: string;
  shopSlug: string;
  sizes: ProductSize[];
  addons: ProductAddon[];
}
export interface PublicProductPage {
  items: PublicProductItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

// ---------- categories ----------
export interface Category {
  id: number;
  name: string;
}
export interface ShopCategory extends Category {
  sortOrder: number;
  productCount: number;
}

// ---------- orders ----------
export interface OrderItem {
  productId: number | null;
  productName: string;
  size: Size;
  sugarLevel: number | null;
  quantity: number;
  note: string | null;
  addons: string[];
  unitPriceUsd: number;
  unitPriceKhr: number;
  lineTotalUsd: number;
  lineTotalKhr: number;
}
export interface ShopOrder {
  id: number;
  orderNo: number;
  customerName: string | null;
  customerPhone: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  paid: boolean;
  status: OrderStatus;
  totalUsd: number;
  totalKhr: number;
  createdAt: string;
  completedAt: string | null;
  items: OrderItem[];
}
export interface ShopOrderList {
  counts: { all: number; active: number; completed: number };
  orders: ShopOrder[];
}
export interface CreateOrderItem {
  productId: number;
  size: Size;
  sugarLevel: number | null;
  quantity: number;
  note: string | null;
  addonIds: number[];
}
export interface CreateOrderRequest {
  customerName: string | null;
  customerPhone: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  items: CreateOrderItem[];
}
/** POST /public/orders: the shop is chosen by shopId and/or shopName (no login). */
export interface PlaceOrderRequest extends CreateOrderRequest {
  shopId?: number | null;
  shopName?: string | null;
}
/**
 * POST /public/shops/{slug}/orders/lookup → PublicOrder[]. Send `phone` (that phone's latest 50
 * orders, newest first) or `orderNo` (that one order); with both, the phone must own the order.
 */
export interface OrderLookupRequest {
  phone?: string;
  orderNo?: number;
}
export interface PublicOrder {
  orderNo: number;
  token: string;
  status: OrderStatus;
  totalUsd: number;
  totalKhr: number;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  createdAt: string;
  telegramUrl: string | null;
  shop: { name: string; slug: string; paymentQrType: PaymentQrType | null; paymentQrUrl: string | null };
  items: OrderItem[];
}

// ---------- shop ----------
export interface PublicShop {
  id: number;
  name: string;
  slug: string;
  phone: string;
  logoUrl: string | null;
  open: boolean;
  paymentQrType: PaymentQrType | null;
  paymentQrUrl: string | null;
  categories: Category[];
  products: PublicProduct[];
}
export interface ShopProfile {
  id: number;
  name: string;
  slug: string;
  phone: string;
  logoUrl: string | null;
  paymentQrType: PaymentQrType | null;
  /** The QR customers see (the chosen kind, or the other image when that one is missing). */
  paymentQrUrl: string | null;
  /** Each kind has its own image. */
  paymentQrKhqrUrl: string | null;
  paymentQrAbaUrl: string | null;
  telegramUsername: string | null;
  telegramLinked: boolean;
  soundEnabled: boolean;
  planStatus: PlanStatus;
  closedReason: ClosedReason | null;
  trialEndsAt: string;
  expiresAt: string;
  menuUrl: string;
}
/** GET /api/shop/telegram — the shop's own bot (token never returned, only a hint) and link status. */
export interface TelegramSettings {
  ownBot: boolean;
  botUsername: string | null;
  botName: string | null;
  tokenHint: string | null;
  /** The platform's fallback bot is configured on the server. */
  platformBotAvailable: boolean;
  /** Bot that actually sends messages: own bot, else platform bot, else null. */
  activeBotUsername: string | null;
  linked: boolean;
  linkedUsername: string | null;
  linkedAt: string | null;
}
export interface SaveTelegramBotRequest {
  botToken: string;
}
export interface ShopAuthResponse {
  token: string;
  shop: ShopProfile;
}
export interface Dashboard {
  today: { orderCount: number; totalUsd: number; totalKhr: number };
  month: { orderCount: number; totalUsd: number; totalKhr: number };
  topProducts: { productId: number | null; productName: string; imageUrl: string | null; quantity: number }[];
  activeOrderCount: number;
}
export interface SubscriptionPayment {
  id: number;
  createdAt: string;
  amountUsd: number;
  method: SubscriptionMethod;
  referenceNo: string;
  status: SubscriptionPaymentStatus;
  periodStart: string | null;
  periodEnd: string | null;
  rejectReason: string | null;
}
export interface Subscription {
  planStatus: PlanStatus;
  closedReason: ClosedReason | null;
  trialEndsAt: string;
  expiresAt: string;
  trialDays: number;
  daysUsed: number;
  daysLeft: number;
  monthlyFeeUsd: number;
  platformKhqrPayload: string;
  /** QR image the admin uploaded or linked; shown instead of platformKhqrPayload when set. */
  platformQrImageUrl: string | null;
  /** Optional payment link the admin set. */
  platformPayLink: string | null;
  payments: SubscriptionPayment[];
}

// ---------- admin ----------
export interface AdminUser {
  id: number;
  name: string;
  email: string;
}
export interface AdminAuthResponse {
  token: string;
  admin: AdminUser;
}
export interface AdminShop {
  id: number;
  name: string;
  slug: string;
  menuUrl: string;
  phone: string;
  planStatus: PlanStatus;
  closedReason: ClosedReason | null;
  expiresAt: string;
  createdAt: string;
}
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}
export interface AdminShopPage extends Page<AdminShop> {
  summary: { total: number; free: number; paid: number; closed: number };
}
export interface AdminPayment {
  id: number;
  createdAt: string;
  shopId: number;
  shopName: string;
  amountUsd: number;
  method: SubscriptionMethod;
  referenceNo: string;
  status: SubscriptionPaymentStatus;
  reviewedAt: string | null;
  rejectReason: string | null;
}
export interface AdminPaymentPage extends Page<AdminPayment> {
  /** totalRevenueUsd / verifiedCount: every approved payment, all time. */
  summary: { revenueThisMonthUsd: number; pendingCount: number; totalRevenueUsd: number; verifiedCount: number };
}

/** A database backup (gzipped SQL) made by the db-backup container. */
export interface BackupFile {
  name: string;
  sizeBytes: number;
  createdAt: string;
}
export interface BackupList {
  /** false = the backup service isn't set up (e.g. API running without Docker). */
  available: boolean;
  items: BackupFile[];
  lastRequestAt: string | null;
}

/** Where shops pay the subscription (admin settings). */
export interface PaymentQrSettings {
  /** Uploaded QR image or a link to one; null = the KHQR from the server settings is used. */
  qrImageUrl: string | null;
  payLink: string | null;
  /** KHQR built from the server settings (read-only), used when qrImageUrl is empty. */
  khqrPayload: string | null;
}
