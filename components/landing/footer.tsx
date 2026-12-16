import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";

const PRODUCT_LINKS = [
  { title: "Features", href: "/features" },
  { title: "Pricing", href: "/pricing" },
  { title: "Certifications", href: "/certifications" },
];

const COMPANY_LINKS = [
  { title: "About", href: "/about" },
  { title: "Blog", href: "/blog" },
  { title: "Contact", href: "/contact" },
];

const LEGAL_LINKS = [
  { title: "Privacy Policy", href: "/privacy" },
  { title: "Terms of Service", href: "/terms" },
  { title: "Refund Policy", href: "/refund-policy" },
];

/** Real certification list from the database, not a hardcoded aspirational one — matches
 * `components/landing/certifications.tsx` so the footer never advertises a cert that isn't
 * actually offered. */
async function getCertNames() {
  const certs = await prisma.certification.findMany({ where: visibleCertificationWhere, orderBy: { name: "asc" }, select: { name: true } });
  return certs.map((c) => c.name);
}

function FooterColumn({ title, links }: { title: string; links: { title: string; href: string }[] }) {
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-foreground/80 hover:text-foreground">
              {link.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export async function Footer() {
  const certNames = await getCertNames();
  const certLinks = certNames.map((name) => ({
    title: name,
    href: `/certifications?cert=${encodeURIComponent(name.toLowerCase())}`,
  }));

  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-12">
        <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
          <div className="flex flex-col items-center gap-2 text-center lg:max-w-xs">
            <Link href="/">
              <Logo size="sm" />
            </Link>
            <p className="text-balance text-sm leading-relaxed text-muted-foreground">
              AI-powered prep for CPA, CMA, and ACCA.
            </p>
            <Button size="sm" className="rounded-full" asChild>
              <Link href="/register">
                Start Learning
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-4 lg:gap-x-16">
            <FooterColumn title="Product" links={PRODUCT_LINKS} />
            <FooterColumn title="Company" links={COMPANY_LINKS} />
            {certLinks.length > 0 && <FooterColumn title="Certifications" links={certLinks} />}
            <FooterColumn title="Legal" links={LEGAL_LINKS} />
          </div>
        </div>

        <div className="mt-16 flex flex-col items-center justify-between gap-3 border-t pt-8 text-xs text-muted-foreground sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Accora Academy. All rights reserved.</p>
          <p className="tracking-wide">Learn. Practice. Succeed.</p>
        </div>
      </div>
    </footer>
  );
}
