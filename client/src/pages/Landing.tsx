import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import {
  Users, Zap, GitBranch, Link2, Activity, Code2,
  ChevronRight, Check, ArrowRight, Menu, X,
} from 'lucide-react';
import Logo from '../components/Logo';

// ── Animation helpers ─────────────────────────────────────────────────────────

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' as const } },
};

const stagger = (delay = 0.1) => ({
  hidden: {},
  show:   { transition: { staggerChildren: delay } },
});

function FadeSection({ children, className = '', delay = 0 }: {
  children: React.ReactNode; className?: string; delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  return (
    <motion.div
      ref={ref}
      variants={fadeUp}
      initial="hidden"
      animate={inView ? 'show' : 'hidden'}
      transition={{ delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ── Fake editor preview ───────────────────────────────────────────────────────

const CODE_LINES = [
  { tokens: [{ t: 'kw', v: 'def ' }, { t: 'fn', v: 'greet' }, { t: 'pl', v: '(' }, { t: 'param', v: 'name' }, { t: 'pl', v: ': str) -> str:' }] },
  { tokens: [{ t: 'ws', v: '    ' }, { t: 'kw', v: 'return ' }, { t: 'str', v: 'f"Hello, {name}! 🚀"' }], indent: true },
  { tokens: [] },
  { tokens: [{ t: 'param', v: 'users' }, { t: 'pl', v: ' = [' }, { t: 'str', v: '"Ravi"' }, { t: 'pl', v: ', ' }, { t: 'str', v: '"Vipin"' }, { t: 'pl', v: ', ' }, { t: 'str', v: '"Sara"' }, { t: 'pl', v: ']' }] },
  { tokens: [{ t: 'kw', v: 'for ' }, { t: 'param', v: 'user' }, { t: 'kw', v: ' in ' }, { t: 'param', v: 'users' }, { t: 'pl', v: ':' }] },
  { tokens: [{ t: 'ws', v: '    ' }, { t: 'fn', v: 'print' }, { t: 'pl', v: '(' }, { t: 'fn', v: 'greet' }, { t: 'pl', v: '(' }, { t: 'param', v: 'user' }, { t: 'pl', v: '))' }], cursor: true },
  { tokens: [] },
  { tokens: [{ t: 'comment', v: '# Output: Hello, Ravi! 🚀' }] },
];

const TOKEN_COLORS: Record<string, string> = {
  kw: 'text-[#c792ea]', fn: 'text-[#82aaff]', param: 'text-[#f78c6c]',
  str: 'text-[#c3e88d]', pl: 'text-[#cdd3de]', comment: 'text-[#546e7a]',
  ws: 'text-transparent',
};

function EditorPreview() {
  const [cursorVisible, setCursorVisible] = useState(true);
  useEffect(() => {
    const id = setInterval(() => setCursorVisible(v => !v), 530);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative select-none">
      {/* Glow */}
      <div className="absolute -inset-8 bg-blue-500/15 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute -inset-4 bg-violet-500/10 blur-2xl rounded-full pointer-events-none" />

      <div className="relative rounded-2xl border border-white/10 bg-[#0d1117] overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.6)]">
        {/* Window chrome */}
        <div className="flex items-center gap-2 px-4 py-3 bg-[#161b22] border-b border-white/5">
          <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
          <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
          <span className="w-3 h-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-xs text-white/30 font-mono">main.py — Python</span>
          {/* User avatars */}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[10px] text-green-400/70 font-mono">3 online</span>
            <div className="flex -space-x-1.5">
              {[['R','#FF6B6B'], ['V','#4ECDC4'], ['S','#45B7D1']].map(([l, c], i) => (
                <div key={i} className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white border border-[#161b22]"
                  style={{ backgroundColor: c }}>
                  {l}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Code */}
        <div className="flex text-xs font-mono leading-6">
          <div className="py-4 px-3 text-right text-white/20 select-none border-r border-white/5 w-9 shrink-0">
            {CODE_LINES.map((_, i) => <div key={i}>{i + 1}</div>)}
          </div>
          <div className="py-4 px-4 flex-1 overflow-hidden">
            {CODE_LINES.map((line, li) => (
              <div key={li} className="relative">
                {line.tokens.map((tok, ti) => (
                  <span key={ti} className={TOKEN_COLORS[tok.t] ?? 'text-white'}>{tok.v}</span>
                ))}
                {line.cursor && (
                  <>
                    <span
                      className="inline-block w-[2px] h-[13px] align-middle ml-px"
                      style={{ backgroundColor: '#FF6B6B', opacity: cursorVisible ? 1 : 0, transition: 'opacity 0.1s' }}
                    />
                    <span className="absolute -top-5 ml-[-4.5rem] bg-[#FF6B6B] text-white text-[9px] font-sans font-semibold px-1.5 py-0.5 rounded whitespace-nowrap">
                      Ravi
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Output */}
        <div className="border-t border-white/5 bg-[#080d14] px-4 py-3">
          <div className="text-[10px] text-white/25 font-mono uppercase tracking-widest mb-1.5">Output</div>
          <div className="text-xs text-[#c3e88d] font-mono space-y-0.5">
            <div>Hello, Ravi! 🚀</div>
            <div>Hello, Vipin! 🚀</div>
            <div>Hello, Sara! 🚀</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Navbar ────────────────────────────────────────────────────────────────────

function Navbar() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How it works', href: '#how-it-works' },
    { label: 'Pricing', href: '#pricing' },
  ];

  const scrollTo = (href: string) => {
    setMenuOpen(false);
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
      scrolled ? 'bg-[#020817]/90 backdrop-blur-xl border-b border-white/[0.06]' : ''
    }`}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <Logo size={30} wordmarkSize="text-base" />
        </button>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map(l => (
            <button key={l.href} onClick={() => scrollTo(l.href)}
              className="text-sm text-white/60 hover:text-white transition-colors duration-200">
              {l.label}
            </button>
          ))}
        </div>

        {/* CTAs */}
        <div className="hidden md:flex items-center gap-3">
          <button onClick={() => navigate('/login')}
            className="text-sm text-white/70 hover:text-white transition-colors duration-200 px-4 py-2">
            Sign In
          </button>
          <button onClick={() => navigate('/login')}
            className="text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg transition-all duration-200 hover:shadow-[0_0_20px_rgba(59,130,246,0.4)]">
            Start for Free
          </button>
        </div>

        {/* Mobile menu toggle */}
        <button className="md:hidden text-white/60 hover:text-white" onClick={() => setMenuOpen(m => !m)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-[#0a1628]/95 backdrop-blur-xl border-t border-white/5 px-6 py-4 space-y-3">
          {navLinks.map(l => (
            <button key={l.href} onClick={() => scrollTo(l.href)}
              className="block w-full text-left text-sm text-white/70 hover:text-white py-2 transition-colors">
              {l.label}
            </button>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <button onClick={() => navigate('/login')}
              className="w-full text-sm text-white/70 py-2 border border-white/10 rounded-lg hover:bg-white/5 transition-colors">
              Sign In
            </button>
            <button onClick={() => navigate('/login')}
              className="w-full text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg transition-colors">
              Start for Free
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}

// ── Hero ──────────────────────────────────────────────────────────────────────

function Hero() {
  const navigate = useNavigate();
  return (
    <section className="relative min-h-screen flex items-center pt-24 pb-16 overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:64px_64px]" />
      {/* Radial fade over grid */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(59,130,246,0.15),transparent)]" />
      <div className="absolute top-1/3 -left-32 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl" />
      <div className="absolute top-1/4 -right-32 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-6 w-full">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left — text */}
          <motion.div variants={stagger(0.12)} initial="hidden" animate="show" className="space-y-8">
            {/* Badge */}
            <motion.div variants={fadeUp}>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                Real-time · 19 Languages · Zero Setup
              </span>
            </motion.div>

            {/* Headline */}
            <motion.div variants={fadeUp} className="space-y-2">
              <h1 className="text-5xl lg:text-7xl font-black leading-[1.05] tracking-tight text-white">
                Code Together,
              </h1>
              <h1 className="text-5xl lg:text-7xl font-black leading-[1.05] tracking-tight">
                <span className="bg-gradient-to-r from-blue-400 via-violet-400 to-pink-400 bg-clip-text text-transparent">
                  Ship Faster.
                </span>
              </h1>
            </motion.div>

            {/* Subtext */}
            <motion.p variants={fadeUp} className="text-lg text-white/50 leading-relaxed max-w-xl">
              A real-time collaborative IDE where your team writes, runs, and reviews code —
              simultaneously, conflict-free. Share a link. Start coding. No accounts required.
            </motion.p>

            {/* CTAs */}
            <motion.div variants={fadeUp} className="flex flex-wrap gap-4">
              <button
                onClick={() => navigate('/login')}
                className="group flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-6 py-3 rounded-xl transition-all duration-200 hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] text-sm"
              >
                Start Coding Free
                <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
              </button>
              <button
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="flex items-center gap-2 text-white/60 hover:text-white border border-white/10 hover:border-white/20 px-6 py-3 rounded-xl transition-all duration-200 text-sm"
              >
                See features
                <ChevronRight size={16} />
              </button>
            </motion.div>

            {/* Social proof */}
            <motion.div variants={fadeUp} className="flex items-center gap-4 text-sm text-white/30">
              <div className="flex -space-x-2">
                {['#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FFEAA7'].map((c, i) => (
                  <div key={i} className="w-7 h-7 rounded-full border-2 border-[#020817]"
                    style={{ backgroundColor: c }} />
                ))}
              </div>
              <span>Join 1,000+ developers coding in real time</span>
            </motion.div>
          </motion.div>

          {/* Right — editor preview */}
          <motion.div
            initial={{ opacity: 0, x: 40, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.3, ease: 'easeOut' }}
            className="hidden lg:block animate-float"
          >
            <EditorPreview />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ── Features ──────────────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: Users,
    title: 'Live Cursor Tracking',
    desc: "See who's typing and where — in real time. Each collaborator's name appears at their cursor and fades after 3 seconds.",
    gradient: 'from-blue-500 to-cyan-500',
  },
  {
    icon: Zap,
    title: 'Run Any Language',
    desc: 'Execute Python, Java, Go, Rust, Ruby, and 14 more languages right in the browser. No install, no config.',
    gradient: 'from-violet-500 to-purple-500',
  },
  {
    icon: GitBranch,
    title: 'Zero Conflict Sync',
    desc: "Powered by Yjs CRDT — every keystroke syncs instantly with no merge conflicts, even on flaky connections.",
    gradient: 'from-pink-500 to-rose-500',
  },
  {
    icon: Link2,
    title: 'Instant Rooms',
    desc: 'Create a room in one click. Share the link. Your team joins in seconds — no account, no download required.',
    gradient: 'from-amber-500 to-orange-500',
  },
  {
    icon: Activity,
    title: 'Presence Awareness',
    desc: "Know who's focused. Collaborators get an \"away\" badge after 10 minutes of silence so you always know who's present.",
    gradient: 'from-green-500 to-emerald-500',
  },
  {
    icon: Code2,
    title: 'Starter Code Per Language',
    desc: "Switch to Python, Go, or any of 19 languages and get a clean, ready-to-run snippet. Hit ▶ Run and see output instantly.",
    gradient: 'from-teal-500 to-cyan-500',
  },
];

function Features() {
  return (
    <section id="features" className="py-28 relative">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_50%,rgba(59,130,246,0.05),transparent)]" />
      <div className="max-w-7xl mx-auto px-6 relative">
        <FadeSection className="text-center mb-16">
          <span className="text-xs font-semibold text-blue-400 uppercase tracking-[0.2em] mb-4 block">
            Why CodeRoom
          </span>
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            Everything your team needs,{' '}
            <span className="text-white/40">nothing it doesn't</span>
          </h2>
          <p className="text-white/50 text-lg max-w-2xl mx-auto">
            Built for developers who want to focus on code, not infrastructure.
          </p>
        </FadeSection>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <FadeSection key={f.title} delay={i * 0.07}>
              <div className="group relative h-full rounded-2xl border border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06] p-6 transition-all duration-300 hover:border-white/[0.15] cursor-default overflow-hidden">
                {/* Hover glow */}
                <div className="absolute -inset-px rounded-2xl bg-gradient-to-br opacity-0 group-hover:opacity-[0.07] transition-opacity duration-300 pointer-events-none" />
                {/* Icon */}
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${f.gradient} flex items-center justify-center mb-5 shadow-lg`}>
                  <f.icon size={18} className="text-white" />
                </div>
                <h3 className="text-base font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-white/45 leading-relaxed">{f.desc}</p>
              </div>
            </FadeSection>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── How it Works ──────────────────────────────────────────────────────────────

const STEPS = [
  {
    num: '01',
    title: 'Create a Room',
    desc: 'Choose your language from 19 options. A unique room ID is generated instantly — no configuration required.',
    color: 'text-blue-400',
    border: 'border-blue-500/30',
    bg: 'bg-blue-500/10',
  },
  {
    num: '02',
    title: 'Share the Link',
    desc: 'Copy your room link with one click and share it with your team. They join instantly — no sign-up needed.',
    color: 'text-violet-400',
    border: 'border-violet-500/30',
    bg: 'bg-violet-500/10',
  },
  {
    num: '03',
    title: 'Code Together',
    desc: 'Edit simultaneously, see live cursors, run code in any language, and watch output appear in real time.',
    color: 'text-pink-400',
    border: 'border-pink-500/30',
    bg: 'bg-pink-500/10',
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="py-28">
      <div className="max-w-7xl mx-auto px-6">
        <FadeSection className="text-center mb-16">
          <span className="text-xs font-semibold text-violet-400 uppercase tracking-[0.2em] mb-4 block">
            How it works
          </span>
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            Up and running in{' '}
            <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
              60 seconds
            </span>
          </h2>
          <p className="text-white/50 text-lg max-w-2xl mx-auto">
            No servers to spin up. No config files. Just share a link.
          </p>
        </FadeSection>

        <div className="grid lg:grid-cols-3 gap-6 relative">
          {/* Connector line (desktop) */}
          <div className="hidden lg:block absolute top-10 left-[calc(33.33%-1px)] right-[calc(33.33%-1px)] h-px bg-gradient-to-r from-blue-500/30 via-violet-500/30 to-pink-500/30" />

          {STEPS.map((step, i) => (
            <FadeSection key={step.num} delay={i * 0.12}>
              <div className={`relative rounded-2xl border ${step.border} ${step.bg} p-8 backdrop-blur-sm`}>
                <div className={`text-5xl font-black ${step.color} opacity-30 mb-4 font-mono`}>{step.num}</div>
                <h3 className="text-xl font-bold text-white mb-3">{step.title}</h3>
                <p className="text-white/50 leading-relaxed text-sm">{step.desc}</p>
              </div>
            </FadeSection>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Pricing ───────────────────────────────────────────────────────────────────

const PLANS = [
  {
    name: 'Free',
    price: '₹0',
    period: 'forever',
    desc: 'Perfect for solo developers and quick pair sessions.',
    highlight: false,
    features: [
      '1 active room',
      'Up to 5 members per room',
      'All 19 languages',
      'In-browser code execution',
      'Live cursor tracking',
      'Community support',
    ],
    cta: 'Start for Free',
    ctaStyle: 'border border-white/10 hover:border-white/20 text-white hover:bg-white/5',
  },
  {
    name: 'Basic',
    price: '₹99',
    period: 'per month',
    desc: 'For small teams shipping features together.',
    highlight: true,
    badge: 'Most Popular',
    features: [
      '5 active rooms',
      'Up to 10 members per room',
      'All 19 languages',
      'In-browser code execution',
      'Live cursor tracking',
      'Inactivity presence badges',
      'Priority support',
    ],
    cta: 'Get Basic',
    ctaStyle: 'bg-blue-600 hover:bg-blue-500 text-white hover:shadow-[0_0_24px_rgba(59,130,246,0.5)]',
  },
  {
    name: 'Premium',
    price: '₹299',
    period: 'per month',
    desc: 'Unlimited everything for serious engineering teams.',
    highlight: false,
    features: [
      'Unlimited rooms',
      'Unlimited members per room',
      'All 19 languages',
      'In-browser code execution',
      'Live cursor tracking',
      'Inactivity presence badges',
      'Dedicated support',
      'Early access to new features',
    ],
    cta: 'Get Premium',
    ctaStyle: 'border border-violet-500/40 hover:border-violet-400/60 text-white hover:bg-violet-500/10',
  },
];

function Pricing() {
  const navigate = useNavigate();
  return (
    <section id="pricing" className="py-28 relative">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_50%,rgba(139,92,246,0.06),transparent)]" />
      <div className="max-w-7xl mx-auto px-6 relative">
        <FadeSection className="text-center mb-16">
          <span className="text-xs font-semibold text-pink-400 uppercase tracking-[0.2em] mb-4 block">
            Pricing
          </span>
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            Simple, transparent{' '}
            <span className="bg-gradient-to-r from-pink-400 to-violet-400 bg-clip-text text-transparent">
              pricing
            </span>
          </h2>
          <p className="text-white/50 text-lg max-w-2xl mx-auto">
            Start free, scale when your team grows. No hidden fees, no surprises.
          </p>
        </FadeSection>

        <div className="grid lg:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan, i) => (
            <FadeSection key={plan.name} delay={i * 0.1} className="h-full">
              <div className={`relative rounded-2xl p-8 h-full flex flex-col transition-all duration-300 ${
                plan.highlight
                  ? 'bg-gradient-to-b from-blue-950/60 to-[#0f172a] border border-blue-500/40 shadow-[0_0_60px_rgba(59,130,246,0.15)]'
                  : 'bg-white/[0.03] border border-white/[0.07] hover:border-white/[0.15]'
              }`}>
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-blue-600 text-white text-xs font-bold px-4 py-1 rounded-full shadow-lg">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <div className="text-sm font-semibold text-white/60 mb-2">{plan.name}</div>
                  <div className="flex items-end gap-1 mb-2">
                    <span className="text-4xl font-black text-white">{plan.price}</span>
                    <span className="text-white/40 text-sm mb-1.5">/{plan.period}</span>
                  </div>
                  <p className="text-sm text-white/45 leading-relaxed">{plan.desc}</p>
                </div>

                <button
                  onClick={() => navigate('/login')}
                  className={`w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 mb-8 ${plan.ctaStyle}`}
                >
                  {plan.cta}
                </button>

                <ul className="space-y-3 mt-auto">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-3 text-sm text-white/60">
                      <Check size={14} className="text-green-400 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeSection>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA Banner ────────────────────────────────────────────────────────────────

function CtaBanner() {
  const navigate = useNavigate();
  return (
    <section className="py-28">
      <FadeSection className="max-w-4xl mx-auto px-6">
        <div className="relative rounded-3xl border border-white/10 bg-gradient-to-br from-blue-950/50 via-violet-950/30 to-[#0f172a] p-12 lg:p-20 text-center overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(59,130,246,0.15),transparent)]" />
          <div className="relative">
            <h2 className="text-4xl lg:text-5xl font-black text-white mb-5 leading-tight">
              Your team is waiting.{' '}
              <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                Start coding together.
              </span>
            </h2>
            <p className="text-white/50 text-lg mb-10 max-w-xl mx-auto">
              Create a room in seconds, invite your team, and build something great — for free.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="group inline-flex items-center gap-2 bg-white text-[#020817] font-bold px-8 py-4 rounded-xl hover:bg-white/90 transition-all duration-200 text-sm hover:shadow-[0_0_40px_rgba(255,255,255,0.2)]"
            >
              Create a Free Room
              <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </FadeSection>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────

function Footer() {
  const navigate = useNavigate();
  return (
    <footer className="border-t border-white/[0.06] py-12">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="mb-3">
              <Logo size={26} wordmarkSize="text-base" />
            </div>
            <p className="text-sm text-white/35 leading-relaxed max-w-xs">
              Real-time collaborative coding for modern development teams. Build faster, together.
            </p>
          </div>
          {/* Links */}
          <div>
            <div className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Product</div>
            <ul className="space-y-3 text-sm text-white/45">
              {['Features', 'Pricing', 'How it works'].map(l => (
                <li key={l}>
                  <button
                    onClick={() => document.getElementById(l.toLowerCase().replace(' ', '-'))?.scrollIntoView({ behavior: 'smooth' })}
                    className="hover:text-white transition-colors"
                  >
                    {l}
                  </button>
                </li>
              ))}
              <li>
                <button onClick={() => navigate('/login')} className="hover:text-white transition-colors">
                  Open Editor
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Legal</div>
            <ul className="space-y-3 text-sm text-white/45">
              {['Privacy Policy', 'Terms of Service', 'Cookie Policy'].map(l => (
                <li key={l}><button className="hover:text-white transition-colors">{l}</button></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/[0.06] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/25">
          <span>© 2025 CodeRoom. Built with ♥ in India.</span>
          <span>Made for developers, by developers.</span>
        </div>
      </div>
    </footer>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#020817] text-white font-sans antialiased">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Pricing />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
