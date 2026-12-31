"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CaretRight,
  ChatCircleDots,
  EnvelopeSimple,
  Lifebuoy,
  PaperPlaneTilt,
  UserPlus,
} from "@phosphor-icons/react";
import { PageHeader } from "@/components/page-header";

const QUICK_LINKS = [
  {
    href: "/mail",
    title: "Mail simulator",
    sub: "Verify your email or reset your password",
    icon: <EnvelopeSimple size={20} />,
  },
  {
    href: "/settings/account",
    title: "Account & security",
    sub: "Change email, password or close your account",
    icon: <Lifebuoy size={20} />,
  },
  {
    href: "/settings/sessions",
    title: "Sessions & devices",
    sub: "See where you are signed in and revoke sessions",
    icon: <ChatCircleDots size={20} />,
  },
  {
    href: "/requests",
    title: "Follow requests",
    sub: "Approve or cancel private-account requests",
    icon: <UserPlus size={20} />,
  },
];

const FAQ = [
  {
    q: "How do I verify my email?",
    a: "Open Mail from Settings, find the verification message and press “Verify email”. You can also request a fresh link from Account settings.",
  },
  {
    q: "Where is my data stored?",
    a: "This preview keeps your account, posts and media in this browser’s local storage. Clearing site data removes them, so export a copy first if you need one.",
  },
  {
    q: "How do I make my account private?",
    a: "Go to Profile settings and turn on Private account. New followers will need your approval before they can see your posts.",
  },
  {
    q: "How do I delete my account?",
    a: "Open Account settings and use the Delete account section. You will be asked for your password to confirm.",
  },
];

export default function SupportPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("account");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!message.trim()) {
      setError("Write a short message so we know how to help.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Enter a valid email address, or leave it blank.");
      return;
    }
    setSent(true);
    setMessage("");
  }

  return (
    <>
      <PageHeader title="Support" subtitle="Help, common questions and contact" back="/feed" />

      <div className="s-settings-page">
        <section className="s-card mb-5 p-5">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
              <Lifebuoy size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-title3 font-bold tracking-tight text-fg">How can we help?</h2>
              <p className="mt-2 text-small leading-relaxed text-text-3">
                Start with the quick links below, or send us a note. Most account tasks can be done
                without waiting for a reply.
              </p>
            </div>
          </div>
        </section>

        <h2 className="s-settings-heading">Quick links</h2>
        <div className="s-card mb-5">
          {QUICK_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="s-row-link">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-semibold text-fg">{item.title}</span>
                <span className="mt-0.5 block text-footnote text-text-4">{item.sub}</span>
              </span>
              <CaretRight size={17} className="chev" />
            </Link>
          ))}
        </div>

        <h2 className="s-settings-heading">Frequently asked</h2>
        <div className="s-card mb-5">
          {FAQ.map((item) => (
            <details key={item.q} className="s-faq">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>

        <h2 className="s-settings-heading">Contact us</h2>
        <section className="s-card p-5">
          <p className="mb-4 text-small leading-relaxed text-text-3">
            Send a message about a problem, a report or a feature request. You can also write to{" "}
            <a href="mailto:support@tirbeo.com" className="font-semibold text-accent-text no-underline hover:underline">
              support@tirbeo.com
            </a>
            .
          </p>

          {sent ? (
            <div className="s-notice is-success" role="status">
              Thanks — your message is ready. This local demo does not send email from your browser;
              write to support@tirbeo.com to reach a real person.
            </div>
          ) : null}

          <form className="s-form mt-4" onSubmit={submit}>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="s-field">
                <span className="s-field-label">Your name</span>
                <input
                  className="s-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Optional"
                  autoComplete="name"
                />
              </label>
              <label className="s-field">
                <span className="s-field-label">Email</span>
                <input
                  className="s-input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </label>
            </div>
            <label className="s-field">
              <span className="s-field-label">Topic</span>
              <select className="s-select" value={topic} onChange={(event) => setTopic(event.target.value)}>
                <option value="account">Account & sign-in</option>
                <option value="safety">Safety & reporting</option>
                <option value="bug">Something is broken</option>
                <option value="feedback">Feedback</option>
              </select>
            </label>
            <label className="s-field">
              <span className="s-field-label">Message</span>
              <textarea
                className="s-textarea"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Tell us what happened and what you expected."
                maxLength={2000}
              />
            </label>
            {error ? (
              <div className="s-notice is-error" role="alert">
                {error}
              </div>
            ) : null}
            <div className="flex justify-end">
              <button type="submit" className="s-btn" disabled={!message.trim()}>
                <PaperPlaneTilt size={16} weight="fill" /> Send message
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
