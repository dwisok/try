/**
 * LIVE-mode integration test: spins a local anvil, deploys the protocol
 * with DeployTestnet.s.sol, then runs deposit → borrow → repay through
 * LiveProtocol exactly as the app would.
 *
 * Requires foundry (anvil + forge) on PATH. Skipped when unavailable.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, defineChain, http, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { LiveProtocol } from '@/lib/protocol/live';

const PORT = 8547;
const RPC = `http://127.0.0.1:${PORT}`;
const ANVIL_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const CONTRACTS_DIR = path.resolve(__dirname, '../contracts');

function hasFoundry(): boolean {
  try {
    execSync('anvil --version', { stdio: 'ignore' });
    execSync('forge --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const foundry = hasFoundry();

describe.skipIf(!foundry)('LiveProtocol on anvil', () => {
  let anvil: ChildProcess;
  let protocol: LiveProtocol;

  beforeAll(async () => {
    anvil = spawn('anvil', ['--port', String(PORT)], { stdio: 'ignore' });
    // Wait for the RPC to come up.
    const chain = defineChain({
      id: 31337,
      name: 'anvil',
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: { default: { http: [RPC] } },
      contracts: {
        multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' },
      },
    });
    const client = createPublicClient({ chain, transport: http(RPC) });
    for (let i = 0; i < 50; i++) {
      try {
        await client.getChainId();
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    // Etch Multicall3 at its canonical address (anvil has none).
    const mc3 = execSync(
      'forge inspect src/mocks/MiniMulticall3.sol:MiniMulticall3 deployedBytecode',
      { cwd: CONTRACTS_DIR, encoding: 'utf8' },
    ).trim();
    const rawRequest = client.request as (args: {
      method: string;
      params: unknown[];
    }) => Promise<unknown>;
    await rawRequest({
      method: 'anvil_setCode',
      params: ['0xcA11bde05977b3631167028862bE2a173976CA11', mc3],
    });

    execSync(
      `forge script script/DeployTestnet.s.sol --rpc-url ${RPC} --broadcast --silent`,
      { cwd: CONTRACTS_DIR, stdio: 'ignore', env: { ...process.env, PRIVATE_KEY: ANVIL_KEY } },
    );

    const deployed = JSON.parse(
      readFileSync(path.join(CONTRACTS_DIR, 'deployments/robinhood.json'), 'utf8'),
    ) as Record<string, Address>;

    const account = privateKeyToAccount(ANVIL_KEY);
    protocol = new LiveProtocol(
      {
        vaultAddress: deployed.vault,
        usdgAddress: deployed.usdg,
        lzEndpoint: null,
        rpcUrl: RPC,
        chainId: 31337,
      },
      {
        publicClient: client,
        walletClient: createWalletClient({ account, chain, transport: http(RPC) }),
        account: account.address,
      },
    );
  }, 120_000);

  afterAll(() => {
    anvil?.kill();
  });

  it('reads markets, regime and stake via multicall', async () => {
    const markets = await protocol.getMarkets();
    expect(markets.length).toBe(8);
    const nvda = markets.find((m) => m.symbol === 'xNVDA');
    expect(nvda).toBeDefined();
    expect(nvda!.priceUsd).toBeCloseTo(184.62, 1);
    expect(nvda!.haircut).toBe(1);
    const mstr = markets.find((m) => m.symbol === 'xMSTR');
    expect(mstr!.haircut).toBe(0.75);

    const regime = await protocol.getRegime();
    expect(['OPEN', 'AFTER_HOURS', 'WEEKEND', 'EARNINGS']).toContain(regime.regime);

    const stake = await protocol.getStake();
    expect(stake.balance).toBeGreaterThan(0); // deployer holds 1B KUDAN
  }, 60_000);

  it('runs deposit → borrow → repay end to end', async () => {
    // Deposit 100 xNVDA (deployer was minted 1M by the deploy script).
    const dep = await protocol.deposit('xNVDA', 100);
    expect(dep.hash).toMatch(/^0x[0-9a-f]{64}$/);

    let pos = await protocol.getPosition();
    expect(pos.collateralUsd).toBeCloseTo(18_462, 0);
    expect(pos.debtUsd).toBe(0);
    expect(pos.maxBorrowUsd).toBeGreaterThan(0);

    // Borrow half the max.
    const borrowAmount = Math.floor(pos.maxBorrowUsd / 2);
    const bor = await protocol.borrow(borrowAmount);
    expect(bor.hash).toMatch(/^0x/);

    pos = await protocol.getPosition();
    expect(pos.debtUsd).toBeGreaterThanOrEqual(borrowAmount);
    expect(pos.hf).toBeGreaterThan(1);
    expect(pos.rank).toBeGreaterThanOrEqual(1);

    // Over-borrowing reverts with a mapped error code.
    await expect(protocol.borrow(pos.maxBorrowUsd * 2)).rejects.toThrow('LTV_EXCEEDED');

    // Repay everything (a bit extra to cover accrued interest; the vault
    // clamps to the outstanding debt).
    const rep = await protocol.repay(pos.debtUsd * 1.01);
    expect(rep.hash).toMatch(/^0x/);

    pos = await protocol.getPosition();
    expect(pos.debtUsd).toBe(0);
    expect(pos.hf).toBe(Infinity);
    expect(pos.rank).toBe(9);
  }, 120_000);
});
