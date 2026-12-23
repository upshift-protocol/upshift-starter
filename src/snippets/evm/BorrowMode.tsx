import { type SyntheticEvent, useEffect, useState } from 'react';
import {
  type BorrowMarket,
  type BorrowPosition,
  type BorrowProgram,
  PROGRAM,
  readBorrowMarkets,
  readBorrowPosition,
} from './borrow-mode';

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export function BorrowMode({
  program = PROGRAM,
  rpcUrl,
}: {
  program?: BorrowProgram;
  rpcUrl?: string;
}) {
  const [markets, setMarkets] = useState<BorrowMarket[] | null>(null);
  const [marketId, setMarketId] = useState('');
  const [borrower, setBorrower] = useState('');
  const [read, setRead] = useState<{
    key: string;
    value: BorrowPosition;
  } | null>(null);
  const [status, setStatus] = useState('');
  const { adapter } = program;

  useEffect(() => {
    if (!adapter) return;
    let live = true;
    readBorrowMarkets(program, rpcUrl).then(
      (next) => {
        if (!live) return;
        setMarkets(next);
        setMarketId(next[0]?.id ?? '');
      },
      (error: unknown) => live && setStatus(errorText(error)),
    );
    return () => {
      live = false;
    };
  }, [program, adapter, rpcUrl]);

  if (!adapter) {
    return (
      <p role="status">
        Set <code>PROGRAM</code> in <code>borrow-mode.ts</code> to a Borrow Mode
        adapter and its deployment block.
      </p>
    );
  }

  const market = markets?.find((m) => m.id === marketId);
  const key = `${marketId}:${borrower}`;
  const position = read?.key === key ? read.value : null;

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!market) return;
    setStatus('Reading the position…');
    try {
      const value = await readBorrowPosition(market, borrower, program, rpcUrl);
      setRead({ key, value });
      setStatus('');
    } catch (error) {
      setStatus(errorText(error));
    }
  };

  return (
    <section className="upshift-vault">
      {markets === null ? <p>Loading markets…</p> : null}
      {markets?.length === 0 ? (
        <p>This program lists no Morpho market.</p>
      ) : null}
      {markets?.length ? (
        <form className="upshift-vault-form" onSubmit={submit}>
          <label>
            Market
            <select
              value={marketId}
              onChange={(event) => setMarketId(event.target.value)}
            >
              {markets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.collateral.symbol} / {m.debt.symbol}, max LTV {m.maxLtv}
                  {m.listed ? '' : ' (removed)'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Borrower
            <input
              value={borrower}
              onChange={(event) => setBorrower(event.target.value.trim())}
              placeholder="0x…"
              spellCheck={false}
            />
          </label>
          <button type="submit" disabled={!borrower}>
            Read position
          </button>
        </form>
      ) : null}
      {position && market ? (
        <dl className="upshift-vault-stats">
          <dt>Collateral</dt>
          <dd>
            {position.collateral} {market.collateral.symbol}
          </dd>
          <dt>Debt</dt>
          <dd>
            {position.debt} {market.debt.symbol}
          </dd>
          <dt>Available to borrow</dt>
          <dd>
            {position.availableToBorrow} {market.debt.symbol}
          </dd>
          <dt>Max withdraw</dt>
          <dd>
            {position.maxWithdraw} {market.collateral.symbol}
          </dd>
          <dt>APR</dt>
          <dd>{position.apr ?? 'unknown'}</dd>
          <dt>Health factor</dt>
          <dd>
            {position.healthFactor ?? 'unknown'}
            {position.alert && position.healthFactor ? ' (below 1.10)' : ''}
          </dd>
          <dt>Setup</dt>
          <dd>{position.setupDone ? 'done' : 'not done'}</dd>
        </dl>
      ) : null}
      {status ? <p role="status">{status}</p> : null}
    </section>
  );
}
