'use client';

import { cn } from 'cn';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';

/** A button that asks first. `onConfirm` returns a promise; the dialog closes when it resolves. */
export function ConfirmButton({ children, title, description, confirmLabel, onConfirm, variant = 'outline', size, className, label, disabled }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant={variant} size={size} className={cn('rounded-full', className)} aria-label={label} disabled={disabled}>
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {error && <p className="m-0 text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Batal</Button></DialogClose>
          <Button variant={variant === 'destructive' ? 'destructive' : 'default'} className="rounded-full" disabled={pending} onClick={confirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
