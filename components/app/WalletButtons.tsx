'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { useAppLang } from '@/lib/useAppLang';

export default function WalletButtons() {
  const { ta } = useAppLang();
  const sol = useWallet();
  const { setVisible } = useWalletModal();

  return (
    <>
      <ConnectButton.Custom>
        {({ account, chain, openAccountModal, openConnectModal, mounted }) => {
          const connected = mounted && account && chain;
          return (
            <button
              className={`wbtn${connected ? ' on' : ''}`}
              onClick={connected ? openAccountModal : openConnectModal}
            >
              {connected ? account.displayName : ta.connectEvm}
            </button>
          );
        }}
      </ConnectButton.Custom>
      <button
        className={`wbtn sol${sol.connected ? ' on' : ''}`}
        onClick={() => {
          if (sol.connected) void sol.disconnect();
          else setVisible(true);
        }}
      >
        {sol.connected && sol.publicKey
          ? `${sol.publicKey.toBase58().slice(0, 4)}…${sol.publicKey.toBase58().slice(-4)}`
          : ta.connectSolana}
      </button>
    </>
  );
}
