import type { Metadata } from 'next';
import DocsContent from '@/components/docs/DocsContent';

export const metadata: Metadata = {
  title: 'KUDAN 九段 — Docs',
  description:
    'How KUDAN works: market-hours risk engine, dual-oracle pricing, dan ranks, liquidations, $KUDAN staking tiers, contracts and security.',
};

export default function DocsPage() {
  return <DocsContent />;
}
