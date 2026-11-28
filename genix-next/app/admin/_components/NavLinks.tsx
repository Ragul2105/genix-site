"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";

const links = [
  { href: "/admin", label: "Enquiries", icon: "message", match: (p: string) => p === "/admin" || p.startsWith("/admin/enquiries") },
  { href: "/admin/settings", label: "Settings", icon: "cog", match: (p: string) => p.startsWith("/admin/settings") },
  { href: "/admin/account", label: "My account", icon: "user", match: (p: string) => p.startsWith("/admin/account") },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="as-nav" aria-label="Admin">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.match(path) ? "page" : undefined}>
          <Icon name={l.icon} size={18} />{l.label}
        </Link>
      ))}
    </nav>
  );
}
