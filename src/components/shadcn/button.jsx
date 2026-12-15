import { cva } from 'class-variance-authority';
import { cn } from 'cn';
import { Slot } from 'radix-ui';

const buttonVariants = cva(
  [
    'inline-flex h-action shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-input text-sm leading-5 font-semibold whitespace-nowrap',
    'transition-colors outline-none hover:border-foreground/35 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
    'disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default: 'border-black/10 bg-primary text-primary-foreground shadow-[0_4px_16px_rgb(242_23_51/0.13),inset_0_1px_rgb(255_255_255/0.14)] hover:bg-primary/90 dark:border-white/20 dark:bg-[linear-gradient(#e21d38,#cf1029)] dark:hover:brightness-110',
        destructive: 'border-destructive/50 bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:hover:bg-destructive/75',
        outline: 'bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-white/20 dark:bg-white/[0.03] dark:hover:bg-white/10',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-foreground/10',
        ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-white/10',
        toggle: 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground aria-pressed:border-foreground/25 aria-pressed:bg-foreground/15 aria-pressed:text-foreground aria-pressed:hover:bg-foreground/20',
      },
      size: {
        default: 'px-3',
        icon: 'w-action p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({ className, variant = 'default', size = 'default', asChild = false, ...props }) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
