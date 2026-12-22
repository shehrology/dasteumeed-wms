import React from 'react';
import { cn } from '../../lib/utils/helpers';
import { getStatusBadgeClass, getStatusLabel } from '../../lib/utils/helpers';

interface BadgeProps {
  status?: 'pending' | 'approved' | 'rejected' | 'correction_requested' | 'deleted';
  children?: React.ReactNode;
  className?: string;
}

export const Badge = ({ status, children, className }: BadgeProps) => {
  const content = children || (status ? getStatusLabel(status) : '');
  const statusClass = status ? getStatusBadgeClass(status) : '';

  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', statusClass, className)}>
      {content}
    </span>
  );
};

// Role badge
interface RoleBadgeProps {
  role: 'admin' | 'finance' | 'president' | 'verification';
  className?: string;
}

export const RoleBadge = ({ role, className }: RoleBadgeProps) => {
  const labels: Record<string, string> = {
    admin: 'Administrator',
    finance: 'Finance Officer',
    president: 'President',
  };
  const classes: Record<string, string> = {
    admin: 'bg-purple-100 text-purple-800',
    finance: 'bg-blue-100 text-blue-800',
    president: 'bg-green-100 text-green-800',
  };

  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', classes[role], className)}>
      {labels[role]}
    </span>
  );
};
