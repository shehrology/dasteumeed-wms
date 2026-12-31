import React from 'react';
import { cn, getStatusBadgeClass, getStatusLabel } from '../../lib/utils/helpers';
import { getRoleBadgeClasses, getRoleDisplayName } from '../../lib/utils/roleColors';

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

interface RoleBadgeProps {
  role?: string | null;
  label?: string;
  className?: string;
}

export const RoleBadge = ({ role, label, className }: RoleBadgeProps) => (
  <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap', getRoleBadgeClasses(role), className)}>
    {label || getRoleDisplayName(role)}
  </span>
);

interface UserRoleBadgeProps {
  name?: string | null;
  role?: string | null;
  showRole?: boolean;
  className?: string;
}

export const UserRoleBadge = ({ name, role, showRole = false, className }: UserRoleBadgeProps) => {
  const displayName = (name || '').trim() || getRoleDisplayName(role);
  const roleLabel = role ? getRoleDisplayName(role) : '';
  const suffix = showRole && roleLabel && displayName.toLowerCase() !== roleLabel.toLowerCase() ? ` (${roleLabel})` : '';
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold max-w-full truncate', getRoleBadgeClasses(role), className)} title={`${displayName}${suffix}`}>
      <span className="truncate">{displayName}{suffix}</span>
    </span>
  );
};