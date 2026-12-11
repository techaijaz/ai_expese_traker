import { cn } from '@/utils/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const TONES = {
  green: 'text-[var(--green)]',
  red: 'text-[var(--red)]',
  amber: 'text-[var(--amber)]',
};

const BADGES = { success: 'green', error: 'red', warning: 'amber' };

/** The one summary card used by every screen, in the same style as the dashboard cards. */
export default function PremiumKpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend, // { value, direction: 'up' | 'down' | 'neutral', label, sentiment? }
  badge, // { text, variant: 'success' | 'error' | 'warning' }
  color = 'blue',
  coloredValue = false,
  className,
}) {
  // 'blue', 'purple' and 'primary' all follow the chosen accent
  const tone = TONES[color] || 'text-accent';
  const TrendIcon = { up: TrendingUp, down: TrendingDown }[trend?.direction] || Minus;
  const good = trend?.sentiment ? trend.sentiment === 'positive' : trend?.direction === 'up';

  return (
    <div className={cn('min-w-0 rounded-2xl border border-border bg-bg2 p-4 md:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs text-text3">
          {title}
          {badge && <span className={cn('ml-2 font-semibold', TONES[BADGES[badge.variant]])}>{badge.text}</span>}
        </div>
        {Icon && <Icon className={cn('h-5 w-5 shrink-0', tone)} />}
      </div>

      <div className={cn('mt-1 break-words text-xl font-bold font-mono md:text-2xl', coloredValue ? tone : 'text-text')}>
        {value}
      </div>

      {trend && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text3">
          <span className={cn('flex items-center gap-1 font-semibold', TONES[good ? 'green' : 'red'])}>
            <TrendIcon className="h-3 w-3" />
            {trend.value}
          </span>
          {trend.label}
        </div>
      )}

      {subtitle && <p className="mt-1 text-xs text-text3">{subtitle}</p>}
    </div>
  );
}
