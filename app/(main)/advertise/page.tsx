"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle, Megaphone } from "@phosphor-icons/react";
import { PageHeader } from "@/components/page-header";

export default function AdvertisePage() {
  const [sent, setSent] = useState(false);
  const [budget, setBudget] = useState("500");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSent(true);
  };

  return (
    <>
      <PageHeader title="Advertise" subtitle="Promote your work on Tirbeo" back="/explore" />

      <div className="s-settings-page">
        <section className="s-card mb-5 p-5">
          <span className="mb-3 grid size-12 place-items-center rounded-2xl border border-border bg-accent-soft text-accent-text">
            <Megaphone size={24} />
          </span>
          <h2 className="text-title3 font-bold tracking-tight text-fg">Put your ad in front of the timeline</h2>
          <p className="mt-2 text-small leading-relaxed text-text-3">
            Tell us what you want to promote. We will reply with placement, pricing, and a draft.
          </p>
        </section>

        {sent ? (
          <div className="s-card flex items-start gap-3 border-success/40 bg-success/10 p-5">
            <CheckCircle size={26} weight="fill" className="mt-0.5 shrink-0 text-success-text" />
            <div>
              <h3 className="text-subhead font-semibold text-fg">Request received</h3>
              <p className="mt-1 text-small text-text-3">We will get back to you with ad options shortly.</p>
              <button type="button" className="s-btn is-secondary mt-4" onClick={() => setSent(false)}>
                Send another request
              </button>
            </div>
          </div>
        ) : (
          <form className="s-form" onSubmit={submit}>
            <label className="s-field">
              <span className="s-field-label">Your name</span>
              <input name="name" className="s-input" placeholder="Bishnu Neupane" required />
            </label>
            <label className="s-field">
              <span className="s-field-label">Email</span>
              <input name="email" type="email" className="s-input" placeholder="you@example.com" required />
            </label>
            <label className="s-field">
              <span className="s-field-label">Budget</span>
              <select
                name="budget"
                className="s-select"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              >
                <option value="500">$500</option>
                <option value="1000">$1,000</option>
                <option value="2500">$2,500</option>
                <option value="5000">$5,000+</option>
              </select>
            </label>
            <label className="s-field">
              <span className="s-field-label">What are you promoting?</span>
              <textarea
                name="details"
                className="s-textarea"
                placeholder="Product, launch date, target audience…"
                required
              />
            </label>
            <button type="submit" className="s-btn">
              <Megaphone size={17} />
              Request ad options
            </button>
          </form>
        )}
      </div>
    </>
  );
}
