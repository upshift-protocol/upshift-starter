import { DEFAULT_RPC, type StarterEnv } from '../integration/config';
import { BorrowMode } from '../snippets/evm/BorrowMode';
import type { BorrowProgram } from '../snippets/evm/borrow-mode';

export function borrowModeSetup(env: StarterEnv): {
  program: BorrowProgram;
  rpcUrl: string;
} {
  return {
    program: {
      chainId: 1,
      adapter: env.VITE_BORROW_ADAPTER ?? '',
      fromBlock: Number.parseInt(env.VITE_BORROW_FROM_BLOCK ?? '', 10) || 0,
    },
    rpcUrl: env.VITE_RPC_ETHEREUM ?? DEFAULT_RPC.ethereum,
  };
}

const SETUP = borrowModeSetup(import.meta.env);

export function BorrowModePage() {
  return (
    <>
      <h1>Borrow Mode</h1>
      <p>
        A Borrow Mode program's markets and a borrower's position, read with the
        SDK's beta borrow module. The code is in{' '}
        <code>src/snippets/evm/borrow-mode.ts</code> and{' '}
        <code>BorrowMode.tsx</code>.
      </p>
      <BorrowMode program={SETUP.program} rpcUrl={SETUP.rpcUrl} />
    </>
  );
}
