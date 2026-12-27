'use client';

import { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { persistConsentToApi } from '@/lib/consent-storage';
import { CONSENT_3_VTON_PHOTO, VTON_AI_DISCLAIMER_LABEL } from './consent-texts';

export interface VtonPhotoConsentCheckboxProps {
  tenantSlug: string;
  onConfirm: () => void;
  onCancel?: () => void;
  disabled?: boolean;
}

/**
 * CONSENT 3 (VTON_PHOTO_TEMP v1.0)
 * INVARIANT: Checkbox MUST NEVER be pre-checked (always starts with checked={false}).
 */
export function VtonPhotoConsentCheckbox({
  tenantSlug,
  onConfirm,
  onCancel,
  disabled = false,
}: VtonPhotoConsentCheckboxProps) {
  const checkboxId = useId();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm() {
    if (!checked || disabled) return;
    setSubmitting(true);
    await persistConsentToApi(
      tenantSlug,
      CONSENT_3_VTON_PHOTO.type,
      'GRANTED',
      CONSENT_3_VTON_PHOTO.policyVersion,
    );
    setSubmitting(false);
    onConfirm();
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface-subtle p-4">
      <label
        htmlFor={checkboxId}
        className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-foreground"
      >
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-border accent-primary"
        />
        <span>{CONSENT_3_VTON_PHOTO.label}</span>
      </label>

      <div className="flex items-start gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>{VTON_AI_DISCLAIMER_LABEL}</span>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button variant="outline" disabled={submitting} onClick={onCancel}>
            {CONSENT_3_VTON_PHOTO.cancelLabel}
          </Button>
        ) : null}
        <Button
          variant="primary"
          disabled={!checked || disabled || submitting}
          onClick={() => void handleConfirm()}
        >
          {CONSENT_3_VTON_PHOTO.confirmLabel}
        </Button>
      </div>
    </div>
  );
}
