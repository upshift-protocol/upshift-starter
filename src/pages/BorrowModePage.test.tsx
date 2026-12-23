import { borrowModeSetup } from './BorrowModePage';

it('reads the program and RPC from the environment', () => {
  expect(
    borrowModeSetup({
      VITE_BORROW_ADAPTER: '0xadapter',
      VITE_BORROW_FROM_BLOCK: '26249061',
      VITE_RPC_ETHEREUM: 'http://127.0.0.1:8579',
    }),
  ).toEqual({
    program: { chainId: 1, adapter: '0xadapter', fromBlock: 26249061 },
    rpcUrl: 'http://127.0.0.1:8579',
  });
});

it('falls back to no program and the public RPC', () => {
  expect(borrowModeSetup({})).toEqual({
    program: { chainId: 1, adapter: '', fromBlock: 0 },
    rpcUrl: 'https://ethereum-rpc.publicnode.com',
  });
});

it('reads every logged block when the deployment block is not a number', () => {
  expect(
    borrowModeSetup({ VITE_BORROW_FROM_BLOCK: 'soon' }).program.fromBlock,
  ).toBe(0);
});
