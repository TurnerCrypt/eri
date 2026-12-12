/** Native SOL is reported under the wrapped-SOL mint address. */
export const SOL_MINT = "So11111111111111111111111111111111111111112";

export type KnownMint = {
  symbol: string;
  name: string;
  coingeckoId: string;
  decimals: number;
  token2022?: boolean;
};

/** Assets most Nigerian earners are paid in. Others are resolved through CoinGecko by mint. */
export const KNOWN_MINTS: Record<string, KnownMint> = {
  [SOL_MINT]: { symbol: "SOL", name: "Solana", coingeckoId: "solana", decimals: 9 },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    symbol: "USDC",
    name: "USD Coin",
    coingeckoId: "usd-coin",
    decimals: 6,
  },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    symbol: "USDT",
    name: "Tether",
    coingeckoId: "tether",
    decimals: 6,
  },
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": {
    symbol: "PYUSD",
    name: "PayPal USD",
    coingeckoId: "paypal-usd",
    decimals: 6,
    token2022: true,
  },
};
