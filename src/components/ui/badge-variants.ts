import './badge.css';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'glass'
  | 'success'
  | 'warning';

export type BadgeSize = 'default' | 'lg';

export function badgeVariants(
  {
    variant = 'default',
    size = 'default',
    className
  }: { variant?: BadgeVariant; size?: BadgeSize; className?: string } = {}
): string {
  return [
    'badge',
    variant !== 'default' && `badge--${variant}`,
    size !== 'default' && `badge--${size}`,
    className
  ]
    .filter(Boolean)
    .join(' ');
}
