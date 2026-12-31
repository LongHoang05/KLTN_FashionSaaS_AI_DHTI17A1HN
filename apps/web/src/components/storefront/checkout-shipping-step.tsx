'use client';

import type { FormEvent } from 'react';
import { Input } from '@/components/ui/input';

export interface CheckoutShippingStepProps {
  locked: boolean;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  note: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onBackToCart: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function CheckoutShippingStep({
  locked,
  shippingName,
  shippingPhone,
  shippingAddress,
  note,
  onNameChange,
  onPhoneChange,
  onAddressChange,
  onNoteChange,
  onBackToCart,
  onSubmit,
}: CheckoutShippingStepProps) {
  return (
    <form
      id="checkout-form"
      onSubmit={onSubmit}
      className="flex flex-col gap-4 rounded-[8px] border border-border bg-surface p-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="font-display text-base font-semibold text-foreground">
          Thông tin người nhận hàng
        </h2>
        <button
          type="button"
          onClick={onBackToCart}
          className="cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          ← Quay lại giỏ hàng
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="shipping-name" className="text-xs font-medium text-foreground">
            Họ và tên *
          </label>
          <Input
            id="shipping-name"
            required
            disabled={locked}
            value={shippingName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Nguyễn Văn A"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="shipping-phone" className="text-xs font-medium text-foreground">
            Số điện thoại *
          </label>
          <Input
            id="shipping-phone"
            required
            disabled={locked}
            value={shippingPhone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="0912000001"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="shipping-address" className="text-xs font-medium text-foreground">
          Địa chỉ giao hàng *
        </label>
        <Input
          id="shipping-address"
          required
          disabled={locked}
          value={shippingAddress}
          onChange={(e) => onAddressChange(e.target.value)}
          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="order-note" className="text-xs font-medium text-foreground">
          Ghi chú giao hàng (tùy chọn)
        </label>
        <Input
          id="order-note"
          disabled={locked}
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Ví dụ: Giao giờ hành chính"
        />
      </div>
    </form>
  );
}
