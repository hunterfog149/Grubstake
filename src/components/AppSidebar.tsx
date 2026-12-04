'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Handshake, Inbox, LayoutDashboard, PieChart, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';

interface NavItem {
  label: string;
  icon: LucideIcon;
  href?: string; // no href: screen not built yet (see README, Next)
}

const NAV: NavItem[] = [
  { label: 'Deal desk', icon: LayoutDashboard, href: '/' },
  { label: 'Requests', icon: Inbox },
  { label: 'Deals', icon: Handshake },
  { label: 'Positions', icon: Briefcase, href: '/positions' },
  { label: 'Exposure', icon: PieChart, href: '/exposure' },
  { label: 'Criteria and limits', icon: SlidersHorizontal },
];

export function AppSidebar({ orgName, overLimits }: { orgName: string; overLimits: number }) {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Grubstake">
              <Link href="/">
                <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">G</span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold text-foreground">Grubstake</span>
                  <span className="truncate text-xs text-muted-foreground">{orgName}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Contractor</SidebarGroupLabel>
          <SidebarMenu>
            {NAV.map(({ label, icon: Icon, href }) => (
              <SidebarMenuItem key={label}>
                {href ? (
                  <SidebarMenuButton asChild isActive={pathname === href} tooltip={label}>
                    <Link href={href} aria-current={pathname === href ? 'page' : undefined}>
                      <Icon />
                      <span>{label}</span>
                    </Link>
                  </SidebarMenuButton>
                ) : (
                  <SidebarMenuButton aria-disabled="true" tooltip={`${label} (coming soon)`} className="cursor-default text-muted-foreground/70 hover:bg-transparent hover:text-muted-foreground/70">
                    <Icon />
                    <span>{label}</span>
                    <span className="ml-auto text-[10px] font-medium tracking-wide uppercase">Soon</span>
                  </SidebarMenuButton>
                )}
                {href === '/exposure' && overLimits > 0 && (
                  <SidebarMenuBadge className="rounded-full bg-destructive-soft text-destructive" aria-label={`${overLimits} limits over`}>
                    {overLimits}
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
