'use client';

import { useState } from 'react';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { persistConsentToApi } from '@/lib/consent-storage';
import { CONSENT_2_AR_CAMERA } from './consent-texts';

export interface ArCameraConsentModalProps {
  tenantSlug: string;
  open: boolean;
  onClose: () => void;
  onGranted: () => void;
  onDenied?: () => void;
}

export function ArCameraConsentModal({
  tenantSlug,
  open,
  onClose,
  onGranted,
  onDenied,
}: ArCameraConsentModalProps) {
  const [submitting, setSubmitting] = useState(false);

  async function handleDeny() {
    setSubmitting(true);
    await persistConsentToApi(
      tenantSlug,
      CONSENT_2_AR_CAMERA.type,
      'DENIED',
      CONSENT_2_AR_CAMERA.policyVersion,
    );
    setSubmitting(false);
    onDenied?.();
    onClose();
  }

  async function handleGrant() {
    setSubmitting(true);
    await persistConsentToApi(
      tenantSlug,
      CONSENT_2_AR_CAMERA.type,
      'GRANTED',
      CONSENT_2_AR_CAMERA.policyVersion,
    );
    setSubmitting(false);
    onGranted();
  }

  return (
    <Modal open={open} onClose={onClose} title={CONSENT_2_AR_CAMERA.title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-border bg-surface-subtle p-3.5">
          <Camera className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <p className="text-sm leading-relaxed text-foreground">{CONSENT_2_AR_CAMERA.body}</p>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={submitting} onClick={() => void handleDeny()}>
            {CONSENT_2_AR_CAMERA.denyLabel}
          </Button>
          <Button variant="primary" disabled={submitting} onClick={() => void handleGrant()}>
            {CONSENT_2_AR_CAMERA.grantLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
