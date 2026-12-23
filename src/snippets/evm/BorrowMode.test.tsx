import { fireEvent, render, screen } from '@testing-library/react';
import { BorrowMode } from './BorrowMode';
import { readBorrowMarkets, readBorrowPosition } from './borrow-mode';

vi.mock('./borrow-mode', () => ({
  PROGRAM: { chainId: 1, adapter: '', fromBlock: 0 },
  readBorrowMarkets: vi.fn(),
  readBorrowPosition: vi.fn(),
}));

const PROGRAM = { chainId: 1, adapter: '0xadapter', fromBlock: 10 };
const MARKET = {
  id: '0xm1',
  collateral: { address: '0xweth', symbol: 'WETH', decimals: 18 },
  debt: { address: '0xusdc', symbol: 'USDC', decimals: 6 },
  listed: true,
  maxLtv: '77.40%',
} as const;
const POSITION = {
  collateral: '10',
  debt: '5000',
  availableToBorrow: '13558.36',
  maxWithdraw: '7.3',
  apr: '5.84%',
  healthFactor: '4.12',
  alert: false,
  setupDone: true,
};

beforeEach(() => vi.clearAllMocks());

it('asks for a program when none is set', () => {
  render(<BorrowMode />);
  expect(screen.getByRole('status')).toHaveTextContent('Set PROGRAM');
  expect(readBorrowMarkets).not.toHaveBeenCalled();
});

it('lists the markets and reads a borrower position', async () => {
  vi.mocked(readBorrowMarkets).mockResolvedValue([
    MARKET,
    { ...MARKET, id: '0xm2', listed: false },
  ]);
  vi.mocked(readBorrowPosition).mockResolvedValue(POSITION);
  render(<BorrowMode program={PROGRAM} rpcUrl="http://rpc" />);

  expect(
    await screen.findByRole('option', {
      name: /WETH \/ USDC, max LTV 77.40%$/,
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('option', { name: /\(removed\)/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Read position' })).toBeDisabled();

  fireEvent.change(screen.getByLabelText('Borrower'), {
    target: { value: ' 0xb ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Read position' }));

  expect(await screen.findByText('5000 USDC')).toBeInTheDocument();
  expect(readBorrowPosition).toHaveBeenCalledWith(
    MARKET,
    '0xb',
    PROGRAM,
    'http://rpc',
  );
  expect(screen.getByText('13558.36 USDC')).toBeInTheDocument();
  expect(screen.getByText('4.12')).toBeInTheDocument();
  expect(screen.getByText('done')).toBeInTheDocument();
});

it('shows an unknown health factor without claiming it is below the alert', async () => {
  vi.mocked(readBorrowMarkets).mockResolvedValue([MARKET]);
  vi.mocked(readBorrowPosition).mockResolvedValue({
    ...POSITION,
    healthFactor: null,
    alert: true,
  });
  render(<BorrowMode program={PROGRAM} />);
  fireEvent.change(await screen.findByLabelText('Borrower'), {
    target: { value: '0xb' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Read position' }));
  expect(await screen.findByText('unknown')).toBeInTheDocument();
  expect(screen.queryByText(/below 1.10/)).not.toBeInTheDocument();
});

it('shows a failed read', async () => {
  vi.mocked(readBorrowMarkets).mockRejectedValue(new Error('RPC down'));
  render(<BorrowMode program={PROGRAM} />);
  expect(await screen.findByRole('status')).toHaveTextContent('RPC down');
});

it('says when the program lists no market', async () => {
  vi.mocked(readBorrowMarkets).mockResolvedValue([]);
  render(<BorrowMode program={PROGRAM} />);
  expect(
    await screen.findByText('This program lists no Morpho market.'),
  ).toBeInTheDocument();
});

it('drops a read position when the market or borrower changes', async () => {
  vi.mocked(readBorrowMarkets).mockResolvedValue([
    MARKET,
    { ...MARKET, id: '0xm2', debt: { ...MARKET.debt, symbol: 'USDT' } },
  ]);
  vi.mocked(readBorrowPosition).mockResolvedValue(POSITION);
  render(<BorrowMode program={PROGRAM} />);
  fireEvent.change(await screen.findByLabelText('Borrower'), {
    target: { value: '0xb' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Read position' }));
  expect(await screen.findByText('5000 USDC')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Market'), {
    target: { value: '0xm2' },
  });
  expect(screen.queryByText('5000 USDC')).not.toBeInTheDocument();
  expect(screen.queryByText('5000 USDT')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Market'), {
    target: { value: '0xm1' },
  });
  expect(screen.getByText('5000 USDC')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Borrower'), {
    target: { value: '0xc' },
  });
  expect(screen.queryByText('5000 USDC')).not.toBeInTheDocument();
});
