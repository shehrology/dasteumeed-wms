import { useState } from 'react';
import React, { ReactNode } from 'react';
import { Link, useLocation, Outlet , useNavigate} from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { isSessionExpiredByActivity, pingUserActivity } from '../../lib/auth/sessionGuard';
import { supabase } from '../../lib/supabase/client';
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { Button } from '../ui/Button';
import { OrgLogo } from '../ui/OrgLogo';
import { cn, getInitials } from '../../lib/utils/helpers';
import { getRoleBadgeClasses } from '../../lib/utils/roleColors';
import { UserRoleBadge } from '../ui/Badge';
import { AppFooter } from './AppFooter';
import {
  LayoutDashboard,
  Users,
  Settings,
  Building2,
  BarChart3,
  LogOut,
  User,
  ChevronDown,
  Menu,
  X,
  Shield,
  DollarSign,
  FileText,
  ClipboardList,
  Activity,
  Trash2,
  Wallet,
  Heart,
  BarChart2,
  Bell,
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
  allowedRoles: ('admin' | 'finance_officer' | 'president' | 'verification' | 'information_secretary' | 'chairman_committee')[];
  title: string;
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  description?: string;
  link?: string;
  metadata?: Record<string, any> | null;
  actor_id?: string | null;
  sender_name?: string | null;
  sender_role?: string | null;
  created_at?: string;
  is_read?: boolean;
}

export function RoleLayout({ children, allowedRoles, title }: LayoutProps) {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [signedAvatarUrl, setSignedAvatarUrl] = useState<string>('');
  const { profile, user, signOut, isAdmin, isFinance, isPresident } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  React.useEffect(() => {
    if (!sidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [sidebarOpen]);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);

  const loadNotifications = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id,title,description,link,metadata,actor_id,created_at,is_read')
        .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`).order('created_at', { ascending: false }).limit(50)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) { console.error('Layout notifications fetch error:', error); } if (!error && Array.isArray(data)) {
        setNotifications((data || []).map((n) => ({ ...n, message: String((n as { description?: string }).description || '') })));
      }
    } catch {
      setNotifications([]);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const formatNotifTimestamp = (iso?: string) => {
  if (!iso) return 'Time unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const formatNotifSender = (n: any) => {
  const meta = n?.metadata || n?.meta || {};
  const name = String(n?.sender_name || meta?.sender_name || meta?.actor_name || meta?.actorName || '').trim();
  const roleRaw = String(n?.sender_role || meta?.sender_role || meta?.actor_role || meta?.actorRole || '').trim();
  const role = roleRaw ? roleRaw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) : '';
  if (name && role && name.toLowerCase() !== role.toLowerCase()) return `${name} (${role})`;
  if (name) return name;
  if (role) return role;
  const txt = `${n?.title || ''} ${n?.message || n?.description || ''}`.toLowerCase();
  if (txt.includes('Finance Officer has submitted') || txt.includes('submitted by finance') || txt.includes('awaiting your review') || txt.includes('new donation') || txt.includes('new welfare')) return 'finance_officer';
  if (txt.includes('correction requested') || txt.includes('approved') || txt.includes('rejected') || txt.includes('president')) return 'President';
  if (txt.includes('admin')) return 'Admin';
  if (n?.event_type === 'record_deleted' || n?.type === 'record_deleted' || txt.includes('record deleted') || txt.includes('deleted')) return 'Admin';
  if (String(n?.event_type || n?.type || '').startsWith('verification_query') || txt.includes('verification')) return 'Verification User';
  if (meta.actor_name) return meta.actor_role ? String(meta.actor_name) + " (" + String(meta.actor_role) + ")" : String(meta.actor_name); return 'System';
};
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const markAllRead = async () => {
    if (!user?.id || unreadCount === 0) return;
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`)
        .eq('is_read', false);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {
      // ignore if table/policy not active yet
    }
  };

  const hasAccess = profile && allowedRoles.includes(profile.role);

  if (!hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="card p-8 max-w-md w-full mx-4 text-center">
          <Shield className="mx-auto h-12 w-12 text-gray-400" />
          <h1 className="mt-4 text-xl font-semibold text-gray-900">Access Denied</h1>
          <p className="mt-2 text-gray-600">
            You don't have permission to access this area. Please contact your administrator.
          </p>
          <Button variant="outline" onClick={signOut} className="mt-6">
            Sign Out
          </Button>
        </div>
      </div>
    );
  }
  const visibleNotifications = notifications.filter((n: any) => !Boolean(n?.metadata?.non_clickable || ['record_deleted', 'admin_delete'].includes(String(n?.event_type || n?.type || '').toLowerCase()) || String(n?.title || '').toLowerCase() === 'entry deleted by admin' || String(n?.title || '').toLowerCase() === 'record deleted'));
  const isDeleteNotif = (n: any) => Boolean(n?.metadata?.non_clickable || ['record_deleted', 'admin_delete'].includes(String(n?.event_type || n?.type || '').toLowerCase()) || String(n?.title || '').toLowerCase() === 'entry deleted by admin' || String(n?.title || '').toLowerCase() === 'record deleted');

  
  const resolveNotifTarget = (n: any) => {
    const raw = `${n?.title || ''} ${n?.message || ''} ${n?.entity_type || ''}`.toLowerCase();
    const status = String(n?.status || n?.meta?.status || '').toLowerCase();
    const refMatch = String(n?.message || n?.title || '').match(/(DON|AID|STM)-[A-Z0-9-]+/i);
    const metaId = n?.metadata?.entity_id || n?.metadata?.id || n?.meta?.entity_id || '';
    const metaRef = n?.metadata?.entity_number || n?.metadata?.entity_numbers || '';
    const linkMatch = String(n?.link || '').match(/\/(?:donations|welfare-aid|aid|statements)\/([^/?#]+)/i);
    const refId = String(n?.entity_id || metaId || metaRef || refMatch?.[0] || (linkMatch ? decodeURIComponent(linkMatch[1]) : '') || '');
    const isCorrection = raw.includes('correction') || status.includes('correction');
    const isApproved = status === 'approved' || (raw.includes('approved') && !raw.includes('awaiting'));
    const kind = raw.includes('aid') || refId.toUpperCase().startsWith('AID') ? 'aid' : raw.includes('statement') || refId.toUpperCase().startsWith('STM') ? 'statements' : 'donations';
    if (isFinance) {
      if (isApproved) return { href: null as string | null, isCorrection, isApproved };
      if (isCorrection) return { href: refId ? `/finance_officer/${kind}/${encodeURIComponent(refId)}/edit` : `/finance_officer/${kind}`, isCorrection, isApproved };
      return { href: `/finance_officer/${kind}`, isCorrection, isApproved };
    }
    if (isPresident) {
      if (kind === 'aid') return { href: refId ? `/president/aid/${encodeURIComponent(refId)}` : '/president/aid', isCorrection, isApproved };
      if (kind === 'statements') return { href: refId ? `/president/statements/${encodeURIComponent(refId)}` : '/president/statements', isCorrection, isApproved };
      return { href: refId ? `/president/donations/${encodeURIComponent(refId)}` : '/president/donations', isCorrection, isApproved };
    }
    const adminKind = kind === 'aid' ? 'welfare-aid' : kind;
    return { href: refId ? `/admin/${adminKind}/${encodeURIComponent(refId)}` : `/admin/${adminKind}`, isCorrection, isApproved };
  };

  
  const handleMarkRead = async (id?: string) => {
    if (!id) return;
    try {
      const sb = (typeof supabase !== "undefined" ? supabase : null);
      if (sb) {
        await sb.from("notifications").update({ is_read: true }).eq("id", id);
      }
      if (typeof setNotifications === "function") {
        setNotifications((prev: any[]) => prev.map((item: any) => item?.id === id ? { ...item, is_read: true } : item));
      }
      if (typeof loadNotifications === "function") {
        void loadNotifications();
      }
    } catch {
      // ignore read-state sync error
    }
  };
  const handleMarkAllRead = async () => {
    try {
      const sb = (typeof supabase !== "undefined" ? supabase : null);
      if (sb) {
        await sb.from("notifications").update({ is_read: true }).eq("is_read", false);
      }
      if (typeof setNotifications === "function") {
        setNotifications((prev: any[]) => prev.map((item: any) => ({ ...item, is_read: true })));
      }
      if (typeof loadNotifications === "function") {
        void loadNotifications();
      }
    } catch {
      // ignore mark-all error
    }
  };

  const navItems = React.useMemo(() => {
    const items: { label: string; href: string; icon: React.ReactNode; roles: ('admin'|'finance_officer'|'president'|'verification'|'information_secretary'|'chairman_committee')[] }[] = [];

    if (isAdmin) {
      items.push(
        { label: 'Dashboard', href: '/admin/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Organization Info', href: '/admin/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Donations', href: '/admin/donations', icon: <Wallet className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Welfare Aid', href: '/admin/welfare-aid', icon: <Heart className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Statements', href: '/admin/statements', icon: <FileText className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Pending Approvals', href: '/admin/pending-approvals', icon: <ClipboardList className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Summary', href: '/admin/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Financial Reporting', href: '/admin/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Members', href: '/admin/members', icon: <Users className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Settings', href: '/admin/settings', icon: <Settings className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Deleted Records', href: '/admin/deletions', icon: <Trash2 className="h-5 w-5" />, roles: ['admin'] },
        { label: 'Audit Logs', href: '/admin/audit', icon: <Activity className="h-5 w-5" />, roles: ['admin'] },
        { label: 'PDF Studio', href: '/pdf-studio/', icon: <FileText className="h-5 w-5" />, roles: ['admin']},
      );
    }

    if (isFinance) {
      items.push(
        { label: 'Dashboard', href: '/finance_officer/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['finance_officer'] },
  { label: 'Organization Info', href: '/finance_officer/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'Donations', href: '/finance_officer/donations', icon: <DollarSign className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'Welfare Aid', href: '/finance_officer/aid', icon: <FileText className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'Statements', href: '/finance_officer/statements', icon: <ClipboardList className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'Summary', href: '/finance_officer/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'Financial Reporting', href: '/finance_officer/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['finance_officer'] },
  { label: 'Registered Members', href: '/finance_officer/members', icon: <Users className="h-5 w-5" />, roles: ['finance_officer'] },
        { label: 'PDF Studio', href: '/pdf-studio/', icon: <FileText className="h-5 w-5" />, roles: ['finance_officer']},
      );
    }

    if (profile?.role === 'verification') {
      items.push(
        { label: 'Dashboard', href: '/verification/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Organization Info', href: '/verification/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Donations', href: '/verification/donations', icon: <Wallet className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Welfare Aid', href: '/verification/welfare-aid', icon: <Heart className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Statements', href: '/verification/statements', icon: <FileText className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Summary', href: '/verification/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Financial Reporting', href: '/verification/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['verification'] },
        { label: 'Query History', href: '/verification/query-history', icon: <ClipboardList className="h-5 w-5" />, roles: ['verification'] },
      );
    }
    if (profile?.role === 'information_secretary') {
      items.push(
        { label: 'Dashboard', href: '/information_secretary/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Organization Info', href: '/information_secretary/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Donations', href: '/information_secretary/donations', icon: <Wallet className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Welfare Aid', href: '/information_secretary/welfare-aid', icon: <Heart className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Statements', href: '/information_secretary/statements', icon: <FileText className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Summary', href: '/information_secretary/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Financial Reporting', href: '/information_secretary/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Query', href: '/information_secretary/query', icon: <ClipboardList className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'Query History', href: '/information_secretary/query-history', icon: <ClipboardList className="h-5 w-5" />, roles: ['information_secretary'] },
        { label: 'PDF Studio', href: '/pdf-studio/', icon: <FileText className="h-5 w-5" />, roles: ['information_secretary']},
      );
    }

    if (profile?.role === 'chairman_committee') {
      items.push(
        { label: 'Dashboard', href: '/chairman_committee/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Organization Info', href: '/chairman_committee/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Donations', href: '/chairman_committee/donations', icon: <Wallet className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Welfare Aid', href: '/chairman_committee/welfare-aid', icon: <Heart className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Statements', href: '/chairman_committee/statements', icon: <FileText className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Summary', href: '/chairman_committee/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Financial Reporting', href: '/chairman_committee/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Query', href: '/chairman_committee/query', icon: <ClipboardList className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'Query History', href: '/chairman_committee/query-history', icon: <ClipboardList className="h-5 w-5" />, roles: ['chairman_committee'] },
        { label: 'PDF Studio', href: '/pdf-studio/', icon: <FileText className="h-5 w-5" />, roles: ['chairman_committee']},
      );
    }
    if (isPresident) {
      items.push(
        { label: 'Dashboard', href: '/president/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['president'] },
        { label: 'Organization Info', href: '/president/organization-info', icon: <Building2 className="h-5 w-5" />, roles: ['president'] },
        { label: 'Financial Reporting', href: '/president/financial-reporting', icon: <BarChart3 className="h-5 w-5" />, roles: ['president'] },
        { label: 'Donations', href: '/president/donations', icon: <DollarSign className="h-5 w-5" />, roles: ['president'] },
        { label: 'Welfare Aid', href: '/president/aid', icon: <FileText className="h-5 w-5" />, roles: ['president'] },
        { label: 'Statements', href: '/president/statements', icon: <ClipboardList className="h-5 w-5" />, roles: ['president'] },
        { label: 'Summary', href: '/president/summary', icon: <BarChart2 className="h-5 w-5" />, roles: ['president'] },
  { label: 'Registered Members', href: '/president/members', icon: <Users className="h-5 w-5" />, roles: ['president'] },
        { label: 'Audit Logs', href: '/president/audit', icon: <Activity className="h-5 w-5" />, roles: ['president'] },
        { label: 'PDF Studio', href: '/pdf-studio/', icon: <FileText className="h-5 w-5" />, roles: ['president']},
      );
    }

    return items.filter(item => item.roles.includes(profile?.role as 'admin'|'finance_officer'|'president'|'verification'|'information_secretary'|'chairman_committee'));
  }, [isAdmin, isFinance, isPresident, profile?.role]);
  // 1-hour inactivity timeout is now centrally enforced by AuthContext.


  const currentRole = profile?.role || '';
  const sidebarTheme = 'bg-white border-gray-200';
  const headerTheme = 'bg-white border-gray-200';
  const roleBasePath = `/${currentRole}`;

  return (
    <div className="min-h-screen bg-gray-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r transform transition-transform duration-200 lg:translate-x-0', sidebarTheme,
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Main navigation"
      >
<div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
            <Link to={`${roleBasePath}/dashboard`} className="flex items-center gap-2">
              <OrgLogo className="h-8 w-8 rounded-lg" />
              <span className="font-semibold text-gray-900">Dast-e-Umeed</span>
            </Link>
            <button
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 py-4 px-3 overflow-y-auto" aria-label="Main">
            <ul className="space-y-1" role="list">
              {navItems.map(item => {
                const isPdfStudio = item.href === '/pdf-studio/';
                return (
                  <li key={item.href} className={isPdfStudio ? 'pt-2' : undefined}>
                    <Link
                      to={item.href}
                      className={cn(
                        'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-all duration-150',
                        isPdfStudio
                          ? cn(
                              'bg-[#065F46] text-white font-semibold shadow-sm hover:bg-[#047857] hover:shadow',
                              location.pathname.startsWith('/pdf-studio') && 'ring-2 ring-emerald-300'
                            )
                          : cn(
                              'font-medium',
                              location.pathname === item.href
                                ? 'bg-primary-50 text-primary-700'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                            )
                      )}
                      onClick={() => setSidebarOpen(false)}
                    >
                      {item.icon}
                      {item.label}
                    </Link>
                  </li>
                );
              })}
          </ul>
          </nav>

          <div className="p-4 border-t border-gray-200">
            <div className="flex items-center gap-3">
              {(profile as any)?.avatar_url ? (<img src={signedAvatarUrl || ((profile as any).avatar_url)} alt={profile?.full_name || 'User'} className="h-10 w-10 rounded-full bg-primary-100 object-cover text-primary-700 font-medium"  onError={async (e) => { const el = e.currentTarget; if (!el.dataset.triedSigned) { el.dataset.triedSigned = '1'; try { const raw = String((profile as any).avatar_url || '').split('?')[0]; const marker = '/avatars/'; const idx = raw.indexOf(marker); const objPath = idx >= 0 ? decodeURIComponent(raw.slice(idx + marker.length)) : ''; if (objPath) { const { data } = await supabase.storage.from(STORAGE_BUCKETS.AVATARS).createSignedUrl(objPath, 3600); if (data?.signedUrl) { setSignedAvatarUrl(data.signedUrl); return; } } } catch {} } setAvatarBroken(true); }} />) : (<div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-medium">
                {getInitials(profile?.full_name || '')}
              </div>)}
              <div className="flex-1 min-w-0">
                <div className="mb-0.5"><UserRoleBadge name={profile?.full_name} role={profile?.role} /></div>
                <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className={cn("sticky top-0 z-30 border-b", headerTheme)}>
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <button
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="flex-1 lg:flex-none">
              <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
            </div>

            <div className="flex items-center gap-3">
              {/* Notifications bell */}
              <div className="relative">
                <button
                  type="button"
                  className="relative p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  onClick={() => { setNotifOpen(!notifOpen); setUserMenuOpen(false); loadNotifications(); }}
                  aria-label="Notifications"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                    <div className="fixed inset-x-3 top-16 z-50 flex max-h-[78vh] w-auto max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96 sm:max-w-none sm:max-h-[32rem]">
                      <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/80 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => { setNotifOpen(false); const r = (profile as any)?.role; navigate(r === "admin" ? "/admin/notifications" : r === "finance_officer" ? "/finance_officer/notifications" : r === "president" ? "/president/notifications" : "/notifications"); }} className="text-sm font-semibold text-gray-900 hover:text-emerald-700 hover:underline cursor-pointer text-left" title="View complete notification history">Notifications</button>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">{unreadCount}</span>
                        </div>
                        <button type="button" onClick={() => { void handleMarkAllRead?.(); }} className="text-xs font-medium text-emerald-700 hover:text-emerald-800">Mark all read</button>
                      </div>
                      <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto overflow-x-hidden overscroll-contain">
                        {notifications.filter((n: any) => !isDeleteNotif(n)).length === 0 ? (
                          <p className="px-4 py-8 text-xs text-gray-500 text-center">No notifications yet.</p>
                        ) : notifications.map((n: any, idx: number) => {
                          const t = resolveNotifTarget(n);
                          const deleteNotif = isDeleteNotif(n);
                          const financeBlocked = Boolean(isFinance && t.isApproved);
                          return (
                            <div
                              key={n.id || idx}
                              onClick={() => {
                                if (!n.is_read) { void (typeof handleMarkRead === 'function' ? handleMarkRead(n.id) : Promise.resolve()); }
                                if (financeBlocked || !t.href) return;
                                setNotifOpen(false);
                                navigate(t.href);
                              }}
                              className={cn('px-4 py-3.5 transition flex flex-col gap-2', financeBlocked ? 'cursor-default bg-gray-50/70 opacity-75' : 'cursor-pointer hover:bg-emerald-50/40')}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold truncate", getRoleBadgeClasses(n?.sender_role || n?.metadata?.sender_role || n?.metadata?.actor_role || formatNotifSender(n)))}>{formatNotifSender(n)}</span>
                                <span className="shrink-0 text-[11px] text-gray-500">{formatNotifTimestamp(n?.created_at)}</span>
                              </div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-gray-900 truncate">{n.title || 'Notification'}</p>
                                  <p className="mt-0.5 text-xs text-gray-600 leading-relaxed">{n.message}</p>
                                </div>
                                <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium', t.isCorrection ? 'bg-amber-100 text-amber-800' : t.isApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800')}>
                                  {isDeleteNotif(n) ? null : (String(n?.event_type || n?.type || '').startsWith('verification_query') ? 'Review Query' : (t.isCorrection ? 'Correction' : t.isApproved ? 'Approved' : 'Review'))}
                                </span>
                              </div>
              </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* User menu */}
              <div className="relative">
                <button
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100"
                  onClick={() => { setUserMenuOpen(!userMenuOpen); setNotifOpen(false); }}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                >
                  {(profile as any)?.avatar_url && !avatarBroken ? (
                    <img
                      src={signedAvatarUrl || ((profile as any).avatar_url)}
                      alt={profile?.full_name || 'User'}
                      className="h-8 w-8 rounded-full bg-primary-100 object-cover shrink-0"
                      onError={async (e) => {
                        const el = e.currentTarget;
                        if (!el.dataset.triedSigned) {
                          el.dataset.triedSigned = '1';
                          try {
                            const raw = String((profile as any).avatar_url || '').split('?')[0];
                            const marker = '/avatars/';
                            const idx = raw.indexOf(marker);
                            const objPath = idx >= 0 ? decodeURIComponent(raw.slice(idx + marker.length)) : '';
                            if (objPath) {
                              const { data } = await supabase.storage.from(STORAGE_BUCKETS.AVATARS).createSignedUrl(objPath, 3600);
                              if (data?.signedUrl) {
                                setSignedAvatarUrl(data.signedUrl);
                                return;
                              }
                            }
                          } catch {}
                        }
                        setAvatarBroken(true);
                      }}
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-medium shrink-0">
                      {getInitials(profile?.full_name || '')}
                    </div>
                  )}
                  <span className="hidden sm:inline-flex"><UserRoleBadge name={profile?.full_name} role={profile?.role} /></span>
                  <ChevronDown className="h-4 w-4 text-gray-500" />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} aria-hidden="true" />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                      <div className="px-4 py-2 border-b border-gray-100">
                        <div className="mb-1"><UserRoleBadge name={profile?.full_name} role={profile?.role} showRole /></div>
                        <p className="text-xs text-gray-500">{profile?.email}</p>
                      </div>
                      <Link
                        to={`${roleBasePath}/profile`}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <User className="h-4 w-4" />
                        Profile
                      </Link>
                      <button
                        onClick={async () => { await signOut(); setUserMenuOpen(false); }}
                        className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-gray-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          {children}
        </main>
          <AppFooter />
      </div>
    </div>
  );
}

export function RoleOutlet({ allowedRoles, title, children }: { allowedRoles: ('admin'|'finance_officer'|'president'|'verification'|'information_secretary'|'chairman_committee')[]; title: string; children?: React.ReactNode }) {
  return (
    <RoleLayout allowedRoles={allowedRoles} title={title}>
      {children ?? <Outlet />}
    </RoleLayout>
  );
}





