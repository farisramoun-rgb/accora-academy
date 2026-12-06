export const SIDEBAR_NAV_ITEMS = [
  {
    title: "Home",
    href: "/home",
    icon: "LayoutDashboard",
  },
  {
    title: "Study",
    href: "/study",
    icon: "BookOpen",
  },
  {
    title: "AI Tutor",
    href: "/ai",
    icon: "Bot",
  },
  {
    title: "Exams",
    href: "/exams",
    icon: "FileText",
  },
  {
    title: "Progress",
    href: "/progress",
    icon: "BarChart3",
  },
] as const;

export const SIDEBAR_BOTTOM_ITEMS = [
  {
    title: "Account",
    href: "/account",
    icon: "User",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: "Settings",
  },
  {
    title: "Notifications",
    href: "/notifications",
    icon: "Bell",
  },
] as const;

export type SidebarNavItem = (typeof SIDEBAR_NAV_ITEMS)[number] | (typeof SIDEBAR_BOTTOM_ITEMS)[number];
