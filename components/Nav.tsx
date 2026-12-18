"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GlasserMark, RunwareMark } from "./Marks";

export default function Nav() {
  const path = usePathname();
  const on = (p: string) => (path === p ? "on" : "");
  if (path?.startsWith("/wedge/slides")) return null;
  return (
    <header className="nav">
      <div className="wrap">
        <Link href="/wedge" className="logo">
          wedge<i>.</i>
        </Link>
        <nav className="navlinks">
          <Link href="/wedge" className={on("/wedge")}>Home</Link>
          <Link href="/wedge/archives" className={on("/wedge/archives")}>Archives</Link>
          <Link href="/wedge/slides" className={on("/wedge/slides")}>Slides</Link>
        </nav>
        <div className="powered">
          <small>POWERED BY</small>
          <span className="brand"><GlasserMark /> Glasser</span>
          <span className="brand"><RunwareMark /> Runware</span>
        </div>
      </div>
    </header>
  );
}
