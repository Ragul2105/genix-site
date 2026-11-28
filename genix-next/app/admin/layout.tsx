import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Genix Admin" },
  robots: { index: false, follow: false },
};

// Every admin page reads the session at request time; there is no static shell worth validating.
export const instant = false;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
