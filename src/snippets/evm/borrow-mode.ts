import { createProvider } from '@upshiftfinance/sdk';
// Borrow Mode is beta: the SDK's root types leave it out, so import it here.
import {
  BORROW_VENUE,
  type IBorrowToken,
  getBorrowMarkets,
  getBorrowPosition,
  getMorphoMarket,
} from '@upshiftfinance/sdk/lib/modules/borrow/index';
import { formatUnits } from 'viem';

export interface BorrowProgram {
  chainId: number;
  adapter: string;
  fromBlock: number;
}

export const PROGRAM: BorrowProgram = {
  chainId: 1,
  adapter: '',
  fromBlock: 0,
};

const RPC_URL = 'https://ethereum-rpc.publicnode.com';
const HEALTH_ALERT = 1_100_000_000_000_000_000n;
const WAD = 18;

export interface BorrowMarket {
  id: string;
  collateral: IBorrowToken;
  debt: IBorrowToken;
  listed: boolean;
  maxLtv: string;
}

export interface BorrowPosition {
  collateral: string;
  debt: string;
  availableToBorrow: string;
  maxWithdraw: string;
  apr: string | null;
  healthFactor: string | null;
  alert: boolean;
  setupDone: boolean;
}

// Collateral is shown to 6 decimals, rounded down, so a max withdraw is never overstated.
const short = (value: bigint, decimals: number) => {
  const [whole = '0', fraction = ''] = formatUnits(value, decimals).split('.');
  const cut = fraction.slice(0, 6).replace(/0+$/, '');
  return cut ? `${whole}.${cut}` : whole;
};

const percent = (wad: bigint) =>
  `${(Number(formatUnits(wad, WAD - 4)) / 100).toFixed(2)}%`;

export async function readBorrowMarkets(
  program = PROGRAM,
  rpcUrl = RPC_URL,
): Promise<BorrowMarket[]> {
  const { chainId, adapter, fromBlock } = program;
  const provider = createProvider(rpcUrl, chainId);
  const markets = await getBorrowMarkets(provider, {
    chainId,
    adapter,
    fromBlock,
  });
  const morpho = markets.filter((m) => m.venue === BORROW_VENUE.Morpho);
  return Promise.all(
    morpho.map(async (m) => {
      const venue = await getMorphoMarket(provider, {
        chainId,
        morpho: m.target,
        marketId: m.venueRef,
      });
      const maxLtv = (venue.lltv * BigInt(m.ltvGuard)) / 1_000_000n;
      return {
        id: m.id,
        collateral: venue.collateral,
        debt: venue.debt,
        listed: m.listed,
        maxLtv: percent(maxLtv),
      };
    }),
  );
}

export async function readBorrowPosition(
  market: BorrowMarket,
  borrower: string,
  program = PROGRAM,
  rpcUrl = RPC_URL,
): Promise<BorrowPosition> {
  const { chainId, adapter } = program;
  const p = await getBorrowPosition(createProvider(rpcUrl, chainId), {
    chainId,
    adapter,
    marketId: market.id,
    borrower,
    alertBelow: HEALTH_ALERT,
  });
  const debt = (v: bigint) => formatUnits(v, market.debt.decimals);
  const noDebt = p.totalDebt === 0n;
  return {
    collateral: short(p.collateral, market.collateral.decimals),
    debt: debt(p.totalDebt),
    availableToBorrow: debt(p.availableToBorrow),
    maxWithdraw: short(p.maxWithdrawCollateral, market.collateral.decimals),
    apr: p.apr === null ? null : percent(p.apr),
    healthFactor: noDebt
      ? 'no debt'
      : p.healthFactor === null
        ? null
        : Number(formatUnits(p.healthFactor, WAD)).toFixed(2),
    alert: p.alert,
    setupDone: p.authorized,
  };
}
