import { readBorrowMarkets, readBorrowPosition } from './borrow-mode';

const sdk = vi.hoisted(() => ({
  getBorrowMarkets: vi.fn(),
  getMorphoMarket: vi.fn(),
  getBorrowPosition: vi.fn(),
}));

vi.mock('@upshiftfinance/sdk', () => ({ createProvider: vi.fn(() => ({})) }));
vi.mock('@upshiftfinance/sdk/lib/modules/borrow/index', () => ({
  BORROW_VENUE: { Morpho: 0, AaveV3: 1, AaveV4: 2 },
  ...sdk,
}));

const PROGRAM = { chainId: 1, adapter: '0xadapter', fromBlock: 10 };
const WETH = { address: '0xweth', symbol: 'WETH', decimals: 18 } as const;
const USDC = { address: '0xusdc', symbol: 'USDC', decimals: 6 } as const;
const MARKET = {
  id: '0xm1',
  collateral: WETH,
  debt: USDC,
  listed: true,
  maxLtv: '77.40%',
};

const position = (over: Record<string, unknown> = {}) => ({
  collateral: 10n * 10n ** 18n,
  venueDebt: 5_000_000_000n,
  spreadOwed: 0n,
  totalDebt: 5_000_000_000n,
  maxBorrow: 18_560_219_620n,
  availableToBorrow: 13_558_363_595n,
  maxWithdrawCollateral: 7_305_796_964_416_700_238n,
  authorized: true,
  apr: 58_390_159_159_216_000n,
  healthFactor: 4_124_493_248_175_101_350n,
  alert: false,
  freeLiquidity: 1n,
  ...over,
});

beforeEach(() => vi.clearAllMocks());

describe('readBorrowMarkets', () => {
  it('keeps Morpho markets, takes their tokens from Morpho and applies the guard to the LLTV', async () => {
    sdk.getBorrowMarkets.mockResolvedValue([
      {
        id: '0xm1',
        venue: 0,
        target: '0xmorpho',
        venueRef: '0xref',
        ltvGuard: 900_000,
        listed: true,
      },
      {
        id: '0xa1',
        venue: 1,
        target: '0xpool',
        venueRef: '0x0',
        ltvGuard: 900_000,
        listed: true,
      },
    ]);
    sdk.getMorphoMarket.mockResolvedValue({
      collateral: WETH,
      debt: USDC,
      lltv: 860_000_000_000_000_000n,
    });

    const markets = await readBorrowMarkets(PROGRAM, 'http://rpc');

    expect(sdk.getBorrowMarkets).toHaveBeenCalledWith(expect.anything(), {
      chainId: 1,
      adapter: '0xadapter',
      fromBlock: 10,
    });
    expect(sdk.getMorphoMarket).toHaveBeenCalledWith(expect.anything(), {
      chainId: 1,
      morpho: '0xmorpho',
      marketId: '0xref',
    });
    expect(markets).toEqual([MARKET]);
  });
});

describe('readBorrowPosition', () => {
  it('formats the position in each token', async () => {
    sdk.getBorrowPosition.mockResolvedValue(position());

    const p = await readBorrowPosition(MARKET, '0xb', PROGRAM, 'http://rpc');

    expect(sdk.getBorrowPosition).toHaveBeenCalledWith(expect.anything(), {
      chainId: 1,
      adapter: '0xadapter',
      marketId: '0xm1',
      borrower: '0xb',
      alertBelow: 1_100_000_000_000_000_000n,
    });
    expect(p).toEqual({
      collateral: '10',
      debt: '5000',
      availableToBorrow: '13558.363595',
      maxWithdraw: '7.305796',
      apr: '5.84%',
      healthFactor: '4.12',
      alert: false,
      setupDone: true,
    });
  });

  it('says no debt without debt, and unknown when the health factor cannot be read', async () => {
    sdk.getBorrowPosition.mockResolvedValueOnce(
      position({ totalDebt: 0n, venueDebt: 0n, healthFactor: 2n ** 256n - 1n }),
    );
    expect((await readBorrowPosition(MARKET, '0xb')).healthFactor).toBe(
      'no debt',
    );

    sdk.getBorrowPosition.mockResolvedValueOnce(
      position({ healthFactor: null, apr: null, alert: true }),
    );
    const unknown = await readBorrowPosition(MARKET, '0xb');
    expect(unknown).toMatchObject({
      healthFactor: null,
      apr: null,
      alert: true,
    });
  });
});

it('shows collateral to 6 decimals, rounded down', async () => {
  sdk.getBorrowPosition.mockResolvedValue(
    position({
      collateral: 1_999_999_999_999_999_999n,
      maxWithdrawCollateral: 10n ** 12n - 1n,
    }),
  );
  const p = await readBorrowPosition(MARKET, '0xb');
  expect(p.collateral).toBe('1.999999');
  expect(p.maxWithdraw).toBe('0');
});
