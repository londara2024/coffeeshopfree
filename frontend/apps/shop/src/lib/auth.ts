import { createTokenStore } from "@mb/ui";

/** JWT for the shop owner (localStorage key `mb_shop_token`). */
export const tokenStore = createTokenStore("mb_shop_token");
