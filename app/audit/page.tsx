import type { Metadata } from 'next';
import AuditContent from '@/components/audit/AuditContent';

export const metadata: Metadata = {
  title: 'KUDAN 九段 — Security Audit',
  description:
    'Internal adversarial security review of the KUDAN contracts: findings, fixes, test coverage, methodology and infrastructure partners.',
};

export default function AuditPage() {
  return <AuditContent />;
}
