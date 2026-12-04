import type { AnchorHTMLAttributes, ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

export function SiteHeading({ children }: { children: ReactNode }) {
  return <h1>{children}</h1>;
}

export function SiteSubheading({ children }: { children: ReactNode }) {
  return <h2>{children}</h2>;
}

const buttonClasses: Record<ButtonVariant, string> = {
  primary: "site-button-primary",
  secondary: "site-button-secondary",
  quiet: "site-button-quiet",
  danger: "site-button-danger",
};

export function SiteButton({
  variant = "primary",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
}) {
  return <Button className={cn("site-button", buttonClasses[variant], className)} {...props}>{children}</Button>;
}

export function SiteActionLink({
  href,
  variant = "primary",
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  children: ReactNode;
}) {
  const classes = cn("site-button", buttonClasses[variant], className);
  if (href.startsWith("/")) return <Link className={classes} href={href} {...props}>{children}</Link>;
  return <a className={classes} href={href} {...props}>{children}</a>;
}

export function SiteLink({ className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={cn("site-link", className)} {...props} />;
}

export function SiteEyebrow({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("site-eyebrow", className)} {...props} />;
}

export function SiteError({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={cn("site-error", className)} role="alert">{children}</p>;
}

export function SiteCard({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return <article className={cn("site-card", className)} {...props}>{children}</article>;
}
