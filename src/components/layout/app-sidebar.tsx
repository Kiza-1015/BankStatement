"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Upload,
  FileStack,
  CalendarClock,
  List,
  PieChart,
  TrendingUp,
  GitCompare,
  Wallet,
  Landmark,
  Settings,
  CreditCard,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/lib/constants";
import { signOutAction } from "@/app/login/actions";

const ICONS = {
  LayoutDashboard,
  Upload,
  FileStack,
  CalendarClock,
  List,
  PieChart,
  TrendingUp,
  GitCompare,
  Wallet,
  Landmark,
  Settings,
} as const;

export function AppSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <CreditCard className="size-5 text-primary" />
          <span className="font-semibold group-data-[collapsible=icon]:hidden">
            Statement Analyzer
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const Icon = ICONS[item.icon as keyof typeof ICONS];
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} onClick={() => isMobile && setOpenMobile(false)} />}
                      isActive={isActive}
                      tooltip={item.label}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center justify-between gap-2 px-2 py-1 group-data-[collapsible=icon]:flex-col">
          <span className="truncate text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            {email}
          </span>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="icon" title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
