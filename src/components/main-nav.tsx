
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  History,
  Home,
  Pill,
  Settings,
  Users,
  Shield,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function MainNav() {
  const pathname = usePathname();

  const navLinks = [
    {
      href: "/",
      label: "Crear Receta",
      icon: Home,
    },
    {
      href: "/history",
      label: "Historial de Recetas",
      icon: History,
    },
    {
      href: "/patients",
      label: "Pacientes",
      icon: Users,
    },
    {
      href: "/medications",
      label: "Medicamentos",
      icon: Pill,
    },
    {
      href: "/settings",
      label: "Configuración",
      icon: Settings,
    },
    {
      href: "/admin",
      label: "Admin",
      icon: Shield,
    },
  ];

  return (
    <>
    {/* Desktop Nav */}
    <nav className="hidden sm:flex sm:flex-col sm:items-center sm:gap-2 sm:px-2 sm:py-5">
      {navLinks.map(({ href, label, icon: Icon }) => (
        <Tooltip key={href}>
          <TooltipTrigger asChild>
            <Link
              href={href}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground md:h-8 md:w-8",
                pathname === href && "bg-accent text-accent-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="sr-only">{label}</span>
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
      ))}
    </nav>
    {/* Mobile Nav */}
     <nav className="sm:hidden flex flex-col gap-4 px-2 py-5">
        {navLinks.map(({ href, label, icon: Icon }) => (
             <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground",
                 pathname === href && "text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
        ))}
    </nav>
    </>
  );
}
