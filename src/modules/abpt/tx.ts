import { BigNumber, constants, providers, utils } from 'ethers';

type WaitError = {
  code?: string;
  cancelled?: boolean;
  receipt?: providers.TransactionReceipt;
};

const tokenEvents = new utils.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withAbort<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return run();

  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return run();
      })
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', onAbort));
  });
}

export async function waitForReceipt(
  response: Pick<providers.TransactionResponse, 'hash' | 'wait'> &
    Partial<Pick<providers.TransactionResponse, 'from' | 'nonce'>>,
  getReceipt: (hash: string) => Promise<providers.TransactionReceipt | null>,
  {
    intervalMs = 4000,
    sleep = delay,
    getNonce,
    signal,
  }: {
    intervalMs?: number;
    sleep?: (ms: number) => Promise<void>;
    getNonce?: (address: string) => Promise<number>;
    signal?: AbortSignal;
  } = {}
): Promise<providers.TransactionReceipt> {
  try {
    return await withAbort(() => response.wait(1), signal);
  } catch (error: unknown) {
    signal?.throwIfAborted();
    const { code, cancelled, receipt } = (error as WaitError | null | undefined) ?? {};
    if (code === 'TRANSACTION_REPLACED' && cancelled === true) throw error;
    if (
      receipt &&
      (code === 'CALL_EXCEPTION' || (code === 'TRANSACTION_REPLACED' && cancelled === false))
    ) {
      return receipt;
    }
  }

  const { hash, from, nonce } = response;
  let advancedNoncePolls = 0;
  while (true) {
    try {
      const receipt = await withAbort(() => getReceipt(hash), signal);
      if (receipt) return receipt;
      if (getNonce && from && typeof nonce === 'number') {
        const latestNonce = await withAbort(() => getNonce(from), signal);
        advancedNoncePolls = latestNonce > nonce ? advancedNoncePolls + 1 : 0;
      }
    } catch {
      signal?.throwIfAborted();
      // Retry temporary RPC failures while waiting for the receipt.
      advancedNoncePolls = 0;
    }
    if (advancedNoncePolls >= 3) {
      throw Object.assign(new Error('Transaction replaced'), { code: 'TRANSACTION_REPLACED' });
    }
    await withAbort(() => sleep(intervalMs), signal);
  }
}

export type TransactionOutcome = {
  kind: 'approve' | 'join' | 'exit';
  expected: BigNumber;
  token: string;
  spender?: string;
  to?: string;
};

export function confirmOutcomeFromLogs({
  kind,
  account,
  expected,
  logs,
  token,
  spender,
  to,
}: TransactionOutcome & {
  account: string;
  logs: readonly Pick<providers.Log, 'address' | 'topics' | 'data'>[];
}): boolean {
  const source = kind === 'join' ? constants.AddressZero : account.toLowerCase();
  const destination = (kind === 'join' ? account : kind === 'exit' ? to : spender)?.toLowerCase();
  if (!destination) return false;

  const tokenAddress = token.toLowerCase();
  const event = kind === 'approve' ? 'Approval' : 'Transfer';
  const topic = tokenEvents.getEventTopic(event);

  return logs.some((log) => {
    if (log.address.toLowerCase() !== tokenAddress || log.topics[0] !== topic) return false;

    try {
      const [from, to, amount] = tokenEvents.decodeEventLog(event, log.data, log.topics) as [
        string,
        string,
        BigNumber
      ];
      return (
        from.toLowerCase() === source &&
        to.toLowerCase() === destination &&
        (kind === 'exit' ? amount.eq(expected) : amount.gte(expected))
      );
    } catch {
      return false;
    }
  });
}
