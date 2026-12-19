export const MARKETING_NAV_ITEMS = [
  { title: "Features", href: "/features" },
  { title: "Pricing", href: "/pricing" },
  { title: "Demo", href: "/demo" },
  { title: "Certifications", href: "/certifications" },
  { title: "About", href: "/about" },
  { title: "Blog", href: "/blog" },
  { title: "Contact", href: "/contact" },
] as const;

export const DASHBOARD_NAV_ITEMS = [
  { title: "Dashboard", href: "/home" },
  { title: "Study", href: "/study" },
  { title: "AI Tutor", href: "/ai" },
  { title: "Exams", href: "/exams" },
  { title: "Progress", href: "/progress" },
] as const;

export const AUTH_REDIRECTS = {
  afterLogin: "/home",
  afterRegister: "/onboarding",
  afterLogout: "/",
} as const;

export const PUBLIC_ROUTES = [
  "/",
  "/features",
  "/pricing",
  "/demo",
  "/certifications",
  "/about",
  "/contact",
  "/blog",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];
