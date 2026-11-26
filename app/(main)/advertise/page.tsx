"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle, Megaphone } from "@phosphor-icons/react";

export default function AdvertisePage() {
  const [sent, setSent] = useState(false);
  const [budget, setBudget] = useState("500");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSent(true);
  };

  return (
    <>
      <header className="topbar">
        <h1>Post Ad</h1>
      </header>

      <div className="ad-page">
        <section className="ad-hero">
          <span className="grok-mark">
            <Megaphone size={26} />
          </span>
          <h2>Put your ad in front of the timeline</h2>
          <p>
            Tell us what you want to promote. We will reply with placement,
            pricing, and a draft.
          </p>
        </section>

        {sent ? (
          <div className="ad-success">
            <CheckCircle size={28} weight="fill" />
            <div>
              <h3>Request received</h3>
              <p>We will get back to you with ad options shortly.</p>
            </div>
          </div>
        ) : (
          <form className="ad-form" onSubmit={submit}>
            <label>
              <span>Your name</span>
              <input name="name" placeholder="Bishnu Neupane" required />
            </label>
            <label>
              <span>Email</span>
              <input
                name="email"
                type="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              <span>Budget</span>
              <select
                name="budget"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              >
                <option value="500">$500</option>
                <option value="1000">$1,000</option>
                <option value="2500">$2,500</option>
                <option value="5000">$5,000+</option>
              </select>
            </label>
            <label>
              <span>What are you promoting?</span>
              <textarea
                name="details"
                placeholder="Product, launch date, target audience…"
                required
              />
            </label>
            <button type="submit" className="btn-primary">
              <Megaphone size={18} />
              Request ad options
            </button>
          </form>
        )}
      </div>
    </>
  );
}
