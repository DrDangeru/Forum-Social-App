import './button.css';

export type ButtonVariant =
  | 'default'
  | 'destructive'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'link'
  | 'glass';

export type ButtonSize = 'default' | 'sm' | 'lg' | 'xs';

export function buttonVariants(
  {
    variant = 'default',
    size = 'default',
    className
  }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}
): string {
  return [
    'btn',
    variant !== 'default' && `btn--${variant}`,
    size !== 'default' && `btn--${size}`,
    className
  ]
    .filter(Boolean)
    .join(' ');
}
