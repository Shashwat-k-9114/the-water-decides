import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { excessFlow } from "@/lib/domain/calc";
import { CANONICAL } from "@/lib/data/generate";

export default function Landing() {
  const ex = excessFlow();
  return (
    <main id="main" className="hero">
      <div className="hero-inner">
        <p className="tc">The Water Decides · Interactive Intelligence Lab</p>
        <h1 style={{ margin: "18px 0 14px", maxWidth: "16ch" }}>You have read the proposal. Now step inside it.</h1>
        <p className="lede" style={{ fontSize: 17, maxWidth: "60ch" }}>
          An independent, synthetic-data demonstration of governed AI and industrial water intelligence. Five fictional plants, over twenty months of seeded daily readings, and one night: at {CANONICAL.times.cycleEnd} a cleaning cycle ended on Line 3, and the water kept running. {ex.excessKlRounded} kL later, someone closed a valve.
        </p>
        <div className="grid g3" style={{ marginTop: 34 }}>
          <Link href="/tour" className="entry">
            <span className="eyebrow">About 3 minutes</span>
            <h2>Executive tour</h2>
            <p>Follow the 2:14 a.m. incident from the first reading to the disclosure it changes. Guided, one screen at a time.</p>
            <span className="go">Start the tour <ArrowRight size={16} aria-hidden /></span>
          </Link>
          <Link href="/overview" className="entry">
            <span className="eyebrow">Open-ended</span>
            <h2>Explore</h2>
            <p>Five plants, incidents, a digital twin, operator messages in four languages, work orders, disclosures and integrations.</p>
            <span className="go">Enter the lab <ArrowRight size={16} aria-hidden /></span>
          </Link>
          <Link href="/engineering" className="entry">
            <span className="eyebrow">For engineers</span>
            <h2>Engineering deep dive</h2>
            <p>The tool registry, schemas, scope checks, execution modes, evaluation results and the limits of what this does.</p>
            <span className="go">See how it works <ArrowRight size={16} aria-hidden /></span>
          </Link>
        </div>
        <div className="callout" style={{ marginTop: 34, maxWidth: 860 }}>
          <b>Before you start.</b> All data is synthetic: the plants, people and readings are invented. Nothing here is connected to FluxGen or any customer system, and nothing here can operate equipment. Analytical answers need human verification. This is an independent portfolio project by <a href="https://shashwatkashyap.com" target="_blank" rel="noopener noreferrer">Shashwat Kashyap</a>, prepared for discussion with FluxGen. It is not an official FluxGen product.
        </div>
      </div>
    </main>
  );
}
