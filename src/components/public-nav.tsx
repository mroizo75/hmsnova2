"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import { RegisterDialog } from "@/components/register-dialog";

const LINKS = [
  { href: "/funksjoner", label: "Funksjoner" },
  { href: "/bransjer", label: "Bransjer" },
  { href: "/digital-hms-tavle", label: "HMS-tavle" },
  { href: "/priser", label: "Priser" },
  { href: "/integrasjoner", label: "Integrasjoner" },
  { href: "/blogg", label: "Blogg" },
];

export function PublicNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 border-b border-[#E2E1DA] bg-[#F6F5F1]/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <Link href="/" className="relative flex h-16 w-40 shrink-0 items-center">
            <Image
              src="/logo-nova.png"
              alt="HMS Nova"
              width={280}
              height={140}
              className="absolute left-0 top-1/2 w-auto -translate-y-1/2"
              style={{ width: "auto", height: "5rem" }}
            />
          </Link>

          <div className="hidden items-center gap-6 lg:flex">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[#46534D] transition-colors hover:text-[#0F1C17]"
              >
                {link.label}
              </Link>
            ))}
            <Link href="/login" className="text-sm font-medium text-[#0F1C17]">
              Logg inn
            </Link>
            <RegisterDialog>
              <button
                type="button"
                className="h-10 rounded-full bg-[#0B6E4F] px-4 text-sm font-semibold text-white hover:bg-[#095c42]"
              >
                Registrer bedrift
              </button>
            </RegisterDialog>
          </div>

          <button
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-[#0F1C17] lg:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Lukk meny" : "Åpne meny"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="space-y-1 border-t border-[#E2E1DA] py-4 lg:hidden">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex min-h-11 items-center text-sm font-medium text-[#0F1C17]"
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/login"
              className="flex min-h-11 items-center text-sm font-medium text-[#0F1C17]"
              onClick={() => setMobileMenuOpen(false)}
            >
              Logg inn
            </Link>
            <div className="pt-3">
              <RegisterDialog onOpenChange={() => setMobileMenuOpen(false)}>
                <button
                  type="button"
                  className="h-11 w-full rounded-full bg-[#0B6E4F] text-sm font-semibold text-white"
                >
                  Registrer bedrift
                </button>
              </RegisterDialog>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
