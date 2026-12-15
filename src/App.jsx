import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowUpRight, Sprout, ScanSearch, CloudSun, Leaf, Droplets,
  Sun, Flower2, Sparkles, ShieldCheck, MapPin, Menu, Activity, FlaskConical, BookOpen, BellRing,
} from "lucide-react";

const features = [
  { icon: Flower2, title: "My Garden", text: "Keep flower profiles, photos, age and personal growing records together." },
  { icon: Sparkles, title: "Mate AI", text: "Get concise, flower-specific guidance in Roman Urdu, Urdu or English." },
  { icon: ScanSearch, title: "Flower Doctor", text: "Upload a photo to review visible symptoms and practical care steps." },
  { icon: Sprout, title: "Flower Studio", text: "Record growth stages and build a visual journey from planting to maturity." },
  { icon: Activity, title: "AI Autopilot", text: "Create a personalised care routine and suggested task schedule." },
  { icon: BookOpen, title: "Smart Flower Library", text: "Explore 100 flowers with planting windows and growing guidance for Punjab." },
  { icon: Flower2, title: "AI Designer", text: "Generate flower arrangements, bouquets and colour combinations." },
  { icon: FlaskConical, title: "Soil & Fertilizer Advisor", text: "Review soil details and receive flower-focused nutrient guidance." },
  { icon: BellRing, title: "Care Reminder", text: "Keep watering, fertilizer and plant-care tasks together with reminders." },
];

const principles = [
  { icon: Droplets, title: "Care with confidence", text: "Build consistent watering and feeding routines." },
  { icon: Sun, title: "Grow for your climate", text: "Use local weather and seasonal planting guidance for Punjab." },
  { icon: Flower2, title: "Design with flowers", text: "Create personal flower arrangements and colour combinations." },
];

function Brand() {
  return (
    <a className="brand" href="/" aria-label="GreenMate AI home">
      <span className="brand-mark"><Sprout size={22} strokeWidth={2.2} /></span>
      <span className="brand-copy"><strong>GREENMATE<span> AI</span></strong><small>GROW SMARTER, LIVE GREENER.</small></span>
    </a>
  );
}

export default function App() {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <main className="page-shell">
      <header className="topbar">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#experience">Experience</a>
          <a href="#features">What you can do</a>
          <a href="#about">Our approach</a>
        </nav>
        <Link className="nav-cta" to="/login">Sign in <ArrowUpRight size={16} /></Link>
        <button className="mobile-menu" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)} type="button"><Menu size={22} /></button>
        {mobileOpen && <nav className="mobile-nav" aria-label="Mobile navigation"><a onClick={() => setMobileOpen(false)} href="#experience">Experience</a><a onClick={() => setMobileOpen(false)} href="#features">What you can do</a><a onClick={() => setMobileOpen(false)} href="#about">Our approach</a></nav>}
      </header>

      <section className="hero" id="experience">
        <div className="hero-copy">
          <motion.div className="eyebrow" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
            <span className="eyebrow-dot" /> YOUR PERSONAL AI GARDENING COMPANION
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .65, delay: .08 }}>
            A little more green.<br /><em>A lot more life.</em>
          </motion.h1>
          <motion.p className="hero-description" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .16 }}>
            Grow a thriving garden with thoughtful AI guidance, plant knowledge and climate-aware care — made for the way Punjab grows.
          </motion.p>
          <motion.div className="hero-actions" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .24 }}>
            <Link className="button-primary" to="/login">Explore GREENMATE <ArrowUpRight size={18} /></Link>
            <a className="text-link" href="#features">Discover the experience <span>→</span></a>
          </motion.div>
          <div className="hero-proof"><ShieldCheck size={17} /><span>Private by design</span><i /> <MapPin size={16} /><span>Rooted in Punjab, Pakistan</span></div>
        </div>
        <motion.div className="hero-visual" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .8, delay: .15 }}>
          <div className="image-wash" />
          <img className="hero-plant" src="https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=1300&q=85" alt="Lush green houseplants in warm natural light" />
          <div className="floating-note note-top"><span className="note-icon"><Sprout size={18} /></span><span><b>Grow with intention</b><small>Small steps, thriving spaces</small></span></div>
          <div className="floating-note note-bottom"><span className="weather-sun"><Sun size={21} /></span><span><b>Climate-aware care</b><small>Guidance for your local season</small></span></div>
          <div className="visual-caption"><span>01 / GROWING WELL</span><span>Nature, made personal</span></div>
        </motion.div>
        <div className="hero-side-label">GROWING WELL IS A JOURNEY</div>
      </section>

      <section className="intro-strip" id="about">
        <div className="strip-label"><span>01</span> A GREENER EVERYDAY</div>
        <p>Whether it’s your first pot or a garden full of life, <strong>GREENMATE AI helps you care for every leaf</strong> with clarity, confidence and a little wonder.</p>
        <div className="strip-flower"><Flower2 size={36} strokeWidth={1.1} /></div>
      </section>

      <section className="feature-section" id="features">
        <div className="section-heading">
          <div><div className="eyebrow dark"><span className="eyebrow-dot" /> THE GREENMATE EXPERIENCE</div><h2>Everything your garden<br /><em>needs to flourish.</em></h2></div>
          <p>One calm, connected place to learn about plants, understand their needs and make every growing space feel more alive.</p>
        </div>
        <div className="feature-grid">
          {features.map((item, index) => {
            const Icon = item.icon;
            return <motion.article className="feature-card" key={item.title} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .5, delay: index * .08 }}>
              <div className="feature-icon"><Icon size={22} strokeWidth={1.7} /></div><span className="feature-number">0{index + 1}</span>
              <h3>{item.title}</h3><p>{item.text}</p><span className="card-arrow"><ArrowUpRight size={18} /></span>
            </motion.article>;
          })}
        </div>
      </section>

      <section className="principles-section">
        <div className="principles-image"><img src="https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1200&q=85" alt="Hands tending young plants in a garden" /><span>LET NATURE FIND ITS WAY</span></div>
        <div className="principles-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> GROW AT YOUR OWN PACE</div>
          <h2>Good gardens begin<br />with <em>good care.</em></h2>
          <div className="principle-list">{principles.map(({ icon: Icon, title, text }) => <div className="principle" key={title}><span><Icon size={20} /></span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div>
        </div>
      </section>

      <section className="closing-cta" id="get-started">
        <div className="closing-leaf"><Sprout size={31} /></div>
        <p className="eyebrow"><span className="eyebrow-dot" /> YOUR GARDEN STORY STARTS HERE</p>
        <h2>Make space for<br /><em>something beautiful.</em></h2>
        <p className="closing-text">GREENMATE AI is being built to bring smarter, more personal gardening to every corner of Punjab.</p>
        <Link className="button-primary auth-cta" to="/login">Create your account <ArrowUpRight size={18} /></Link>
      </section>

      <footer className="footer"><Brand /><span>© {new Date().getFullYear()} GREENMATE AI. Made to help things grow.</span><a href="#experience">Back to top ↑</a></footer>
    </main>
  );
}