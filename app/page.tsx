import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Plus,
  MousePointer2,
  Mail,
  CalendarDays,
  PenLine,
} from "lucide-react";
import Brand from "../components/Brand";
import Sprite from "../components/Sprite";
export default function Home() {
  return (
    <>
      <header className="site-header wrap">
        <Brand />
        <nav aria-label="Main">
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Pricing</a>
          <Link className="button small dark" href="/access">
            Enter demo <ArrowUpRight size={15} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="hero wrap">
          <div className="hero-copy">
            <div className="status-label">
              <i /> Public test is open
            </div>
            <h1>
              Gamify your
              <br />
              <span>workflow.</span>
              <svg className="spark" viewBox="0 0 56 56" aria-hidden="true">
                <path
                  d="M28 0v56M0 28h56M8 8l40 40M8 48L48 8"
                  stroke="currentColor"
                  strokeWidth="6"
                />
              </svg>
            </h1>
            <div className="hero-bottom">
              <p>
                Your agents. Your office.
                <br />A little less work. A lot more play.
              </p>
              <Link className="button dark" href="/access">
                Build your team <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
          <div className="office-preview">
            <div className="preview-bar">
              <span>
                <i /> Pangea HQ
              </span>
              <span>YOUR NEXT WORKSPACE</span>
              <span className="preview-dots">● ● ●</span>
            </div>
            <div className="landing-scene">
              <img
                src="/pangea-agents/office/pangea-office-day.webp"
                alt="A warm single-floor office with three desks for your agent team"
              />
              <div className="scene-label">A home for your best work.</div>
              <div className="landing-ryan">
                <div className="speech">Let’s get your team together.</div>
                <Sprite size={168} />
                <span className="nameplate">
                  Ryan <b>Manager</b>
                </span>
              </div>
              <div className="landing-creator">
                <Sprite outfit="creative" size={142} />
                <span className="nameplate">Your next hire</span>
              </div>
              <Link href="/access" className="empty-slot">
                <Plus size={24} />
                <span>Add your agent</span>
              </Link>
              <div className="scene-cursor">
                <MousePointer2 size={21} fill="currentColor" />
                <span>You</span>
              </div>
              <span className="demo-caption">
                Interactive demo • No live integrations
              </span>
            </div>
          </div>
          <div className="hero-foot">
            <span>Small team. Big possibilities.</span>
            <span>
              01 manager <span className="muted">/</span> 02 agents{" "}
              <span className="muted">/</span> Your rules
            </span>
          </div>
        </section>
        <section id="how-it-works" className="how-section wrap">
          <div className="section-top">
            <span className="section-index">01 / THE IDEA</span>
            <h2>
              Give every agent
              <br />a job.
            </h2>
            <p>
              One manager keeps the team moving.
              <br />
              Your agents take care of the details.
            </p>
          </div>
          <div className="roles">
            <article>
              <Mail size={25} />
              <h3>Clear your inbox</h3>
              <p>Sort emails. Draft replies. Flag what matters.</p>
            </article>
            <article>
              <CalendarDays size={25} />
              <h3>Keep things moving</h3>
              <p>Plan your day. Track tasks. Follow up.</p>
            </article>
            <article>
              <PenLine size={25} />
              <h3>Make it yours</h3>
              <p>Write a role. Pick an outfit. Build your team.</p>
            </article>
          </div>
          <p className="quiet-note">
            Try the setup today. Agent actions and connections are simulated in
            this demo.
          </p>
          <div className="steps-strip">
            <span>
              <b>01</b> Describe
            </span>
            <span>
              <b>02</b> Dress
            </span>
            <span>
              <b>03</b> Connect
            </span>
            <span className="step-end">
              Ready for work <Check size={18} />
            </span>
          </div>
        </section>
        <section id="pricing" className="pricing-section">
          <div className="wrap">
            <div className="section-top">
              <span className="section-index">02 / YOUR TEAM</span>
              <h2>
                Start small.
                <br />
                Grow your office.
              </h2>
              <p>
                A free team to get going.
                <br />
                More room when you need it.
              </p>
            </div>
            <div className="plans">
              <article className="plan">
                <div className="plan-title">
                  <h3>Free</h3>
                  <span>For your first team</span>
                </div>
                <p className="price">
                  $0 <span>/ forever</span>
                </p>
                <ul>
                  <li>
                    <Check />3 agents: 1 manager + 2 agents
                  </li>
                  <li>
                    <Check />
                    Custom roles and outfits
                  </li>
                  <li>
                    <Check />
                    Limited integrations at launch
                  </li>
                </ul>
                <Link className="button dark" href="/access">
                  Try the free demo <ArrowUpRight size={18} />
                </Link>
              </article>
              <article className="plan pro">
                <div className="plan-title">
                  <h3>Pro</h3>
                  <span className="pill">Coming soon</span>
                </div>
                <p className="price pro-price">
                  More room.
                  <br />
                  More possibilities.
                </p>
                <ul>
                  <li>
                    <Check />
                    More agents
                  </li>
                  <li>
                    <Check />
                    More integrations
                  </li>
                  <li>
                    <Check />
                    Monthly subscription
                  </li>
                </ul>
                <p className="pro-note">Pricing announced at launch.</p>
              </article>
            </div>
          </div>
        </section>
        <section className="closing wrap">
          <div>
            <h2>Your office is waiting.</h2>
            <p>Meet your manager. Create your first agent.</p>
          </div>
          <Link className="button dark" href="/access">
            Enter Pangea <ArrowUpRight size={20} />
          </Link>
        </section>
      </main>
      <footer className="site-footer wrap">
        <Brand />
        <span>Work, with a little more character.</span>
        <span>Public test / 2026</span>
      </footer>
    </>
  );
}
