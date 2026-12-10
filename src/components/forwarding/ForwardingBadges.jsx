import { getForwardingStatusConfig, getUrgencyConfig } from '@/constants/agencies.constants';

export function ForwardingStatusBadge({ status }) {
  const { label, color } = getForwardingStatusConfig(status);
  return (
    <span className="badge" style={{ '--badge-color': color }}>
      <span className="badge-dot" />
      {label}
    </span>
  );
}

export function UrgencyBadge({ urgency, short = false }) {
  const config = getUrgencyConfig(urgency);
  return (
    <span className="badge urgency-badge" style={{ '--badge-color': config.color }}>
      {short ? config.short : config.label}
    </span>
  );
}
