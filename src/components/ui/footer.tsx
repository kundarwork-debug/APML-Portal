"use client";

import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowUp, ArrowUpRight, Github, Heart, Mail, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import "./PortalFooter.css";

interface SocialLink {
  name: string;
  href: string;
}

interface FooterLink {
  name: string;
  href?: string;
  className?: string;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

interface FooterProps extends React.HTMLAttributes<HTMLElement> {
  brand: {
    name: string;
    description: string;
    logoSrc?: string;
  };
  socialLinks: SocialLink[];
  columns: FooterColumn[];
  copyright?: string;
}

function isExternalHref(href: string) {
  return !(href.startsWith("/") && !href.startsWith("//"));
}

function FooterHref({
  href,
  children,
  className,
  ariaLabel,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  if (!isExternalHref(href)) {
    return (
      <Link to={href} className={className} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      className={className}
      aria-label={ariaLabel}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

export const Footer = React.forwardRef<HTMLElement, FooterProps>(
  ({ className, brand, socialLinks, columns, copyright, ...props }, ref) => (
    <footer ref={ref} className={cn("pf-root", className)} {...props}>
      <div className="pf-inner">
        <div className="pf-grid">
          <div className="pf-brand-col">
            <Link to="/" className="pf-brand" aria-label={`${brand.name} Home`}>
              <img
                className="pf-brand-logo"
                src={brand.logoSrc || "/logo.svg"}
                alt=""
                width={32}
                height={32}
              />
              <span className="pf-brand-name">
                APML <em>Portal</em>
              </span>
            </Link>
            <p className="pf-desc">{brand.description}</p>
            <div className="pf-socials" aria-label="Social links">
              {socialLinks.map((link) => {
                const key = link.name.toLowerCase();
                const Icon = key.includes("whatsapp")
                  ? MessageCircle
                  : key.includes("github")
                    ? Github
                    : key.includes("gmail") || key.includes("email")
                      ? Mail
                      : null;
                return (
                  <FooterHref
                    key={link.name}
                    href={link.href}
                    className="pf-social"
                    ariaLabel={link.name}
                  >
                    {Icon ? (
                      <Icon size={16} aria-hidden="true" />
                    ) : (
                      <span aria-hidden="true">{link.name === "X" ? "𝕏" : "GH"}</span>
                    )}
                  </FooterHref>
                );
              })}
            </div>
          </div>

          {columns.map(({ title, links }) => (
            <div key={title} className="pf-col">
              <h3 className="pf-col-title">{title}</h3>
              <ul className="pf-col-list">
                {links.map(({ name, href, className: linkClass }) => {
                  const target = href || "#";
                  const external = isExternalHref(target);
                  const isSupport = Boolean(linkClass?.includes("apml-support-link"));
                  return (
                    <li key={name}>
                      <FooterHref
                        href={target}
                        className={cn("pf-link", isSupport && "is-support", linkClass)}
                      >
                        {isSupport && <Heart size={13} aria-hidden="true" />}
                        <span>{name}</span>
                        {external && <ArrowUpRight size={13} className="pf-link-ext" aria-hidden="true" />}
                      </FooterHref>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="pf-bottom">
          <div className="pf-meta">
            {copyright && <p>© {copyright}</p>}
            <span className="pf-sep" aria-hidden="true">·</span>
            <p className="pf-credit">
              Developed &amp; maintained by{" "}
              <Link to="/about">PRASAD KUNDAR</Link>
            </p>
          </div>

          <button
            type="button"
            className="pf-top-btn"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <ArrowUp size={15} aria-hidden="true" />
            <span>Back to top</span>
          </button>
        </div>
      </div>
    </footer>
  ),
);

Footer.displayName = "Footer";
