'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { persistConsentToApi, readConsentRecord } from '@/lib/consent-storage';
import type { ConsentActionValue } from '@/lib/storefront-types';
import { CONSENT_1_BEHAVIOR } from './consent-texts';

export interface BehaviorConsentBannerProps {
  tenantSlug: string;
  forceOpen?: boolean;
  onDecision?: (action: ConsentActionValue) => void;
  onCloseForceOpen?: () => void;
}

export function BehaviorConsentBanner({
  tenantSlug,
  forceOpen = false,
  onDecision,
  onCloseForceOpen,
}: BehaviorConsentBannerProps) {
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [currentAction, setCurrentAction] = useState<ConsentActionValue | null>(null);

  useEffect(() => {
    const existing = readConsentRecord(tenantSlug, CONSENT_1_BEHAVIOR.type);
    if (existing) {
      setCurrentAction(existing.action);
      setVisible(false);
    } else {
      setCurrentAction(null);
      setVisible(true);
    }
  }, [tenantSlug]);

  const isShown = forceOpen || visible;
  if (!isShown) return null;

  async function handleAction(action: ConsentActionValue) {
    setSubmitting(true);
    await persistConsentToApi(
      tenantSlug,
      CONSENT_1_BEHAVIOR.type,
      action,
      CONSENT_1_BEHAVIOR.policyVersion,
    );
    setCurrentAction(action);
    setVisible(false);
    setSubmitting(false);
    onDecision?.(action);
    onCloseForceOpen?.();
  }

  return (
    <aside
      role="region"
      aria-label="Cài đặt riêng tư hành vi phiên"
      className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-3xl rounded-lg border border-border bg-surface p-4 text-foreground shadow-md md:bottom-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
            <h2 className="text-sm font-semibold text-foreground">{CONSENT_1_BEHAVIOR.title}</h2>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{CONSENT_1_BEHAVIOR.body}</p>
          {currentAction ? (
            <p className="text-xs text-muted-foreground">
              Trạng thái hiện tại:{' '}
              <span className="font-mono font-medium text-foreground">{currentAction}</span>
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => void handleAction(currentAction === 'GRANTED' ? 'REVOKED' : 'DENIED')}
          >
            {CONSENT_1_BEHAVIOR.denyLabel}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={submitting}
            onClick={() => void handleAction('GRANTED')}
          >
            {CONSENT_1_BEHAVIOR.grantLabel}
          </Button>
        </div>
      </div>
    </aside>
  );
}
