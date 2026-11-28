import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CircuitBoard,
  Cloud,
  Cpu,
  FileCode2,
  Gauge,
  Layers,
  LineChart,
  Share2,
  Sigma,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { TEMPLATES, FAMILY_LABEL } from '@/lib/data/templates';
import { TileGlyph } from '@/components/marketing/TileGlyph';
import { HeroEquivalent } from '@/components/marketing/HeroEquivalent';
import { cachedEquivalent } from '@/lib/cache';
import { formatSI, formatPhasor } from '@/lib/engine/format';
import { abs } from '@/lib/engine/complex';

/**
 * Page de garde — thème « faisceau ».
 *
 * L'ambiance vient de la référence fournie : une chambre noire, du béton pâle
 * et une dalle de lumière orange qui découpe l'image. Le thème est porté par la
 * classe `cover` ; les jetons de couleur sont posés sur `body:has(.cover)` pour
 * que la navigation et le pied de page suivent eux aussi (voir globals.css).
 * Aucun composant partagé n'est réécrit, aucune autre page n'est touchée.
 *
 * Seules les couches visuelles changent ici : les montages, les équivalents et
 * toutes les valeurs restent calculés par le moteur.
 */
/**
 * Symbole dessiné dans la vignette. Il suit la famille (source de tension,
 * source de courant, résistance, bobine, condensateur) tout en alternant d'une
 * tuile à l'autre : deux voisines ne montrent jamais le même pictogramme. Une
 * seule table, une seule grille — pas de variante par rangée.
 */
const GLYPHS: Record<string, 'vsource' | 'isource' | 'resistor' | 'capacitor' | 'inductor'> = {
  'thevenin-serie': 'vsource',
  'norton-parallele': 'isource',
  'equivalence-tn': 'vsource',
  'thevenin-ac-rl': 'inductor',
  'norton-ac-rl': 'isource',
  'dipoles-equivalents': 'resistor',
  'labo-calcul-tn': 'capacitor',
  'transformation-sources': 'isource',
  'hub-equivalence': 'vsource',
  'bobines-impedances': 'inductor',
};

const glyphKind = (slug: string) => GLYPHS[slug] ?? 'resistor';

/** deux tons chauds suffisent : lumière orange et braise */
const glyphAccent = (family: string) => (family === 'sources' ? 'coral' : 'amber');

export default function HomePage() {
  /* le montage du hero : c'est le diviseur R₁–R₂, la porte d'entrée du produit.
     On calcule son équivalent une fois ici et on passe les valeurs au schéma —
     aucune valeur n'est écrite en dur dans le dessin. */
  const heroTemplate = TEMPLATES[0];
  const heroDoc = heroTemplate.build();
  const heroEq = cachedEquivalent(heroDoc);
  const heroSource = heroDoc.components.find((c) => c.kind === 'vsource');
  const heroResistors = heroDoc.components.filter((c) => c.kind === 'resistor');
  const hero = {
    vth: heroEq.ok ? formatPhasor(heroEq.vth) : '—',
    rth: heroEq.ok ? formatSI(abs(heroEq.rth), 'Ω') : '—',
    inorton: heroEq.ok ? formatPhasor(heroEq.inorton, 'A') : '—',
    check: `${heroEq.verificationErrorPct.toFixed(1).replace('.', ',')} %`,
    values: {
      e: heroSource ? formatSI(heroSource.value, 'V') : '—',
      r1: heroResistors[0] ? formatSI(heroResistors[0].value, 'Ω') : '—',
      r2: heroResistors[1] ? formatSI(heroResistors[1].value, 'Ω') : '—',
    },
  };

  /* les dix montages mis en avant : deux rangées de cinq, une seule grille */
  const tiles = TEMPLATES.slice(0, 10).map((template) => {
    const doc = template.build();
    const eq = cachedEquivalent(doc);
    return {
      template,
      vth: eq.ok ? formatPhasor(eq.vth) : '—',
      rth: eq.ok ? formatSI(abs(eq.rth), 'Ω') : '—',
    };
  });

  const features = [
    {
      icon: CircuitBoard,
      title: 'Grille de montage magnétique',
      body: 'Palette de 13 dipôles, accrochage aux nœuds, rotation, inversion, interrupteurs. Les fils fusionnent les nœuds automatiquement.',
    },
    {
      icon: Sigma,
      title: 'MNA complexe, vérifié',
      body: 'Analyse nodale modifiée en continu et en sinusoïdal. Chaque équivalent est recoupé par un court-circuit simulé entre A et B.',
    },
    {
      icon: Users,
      title: 'Multiwork à 5 chiffres',
      body: 'Ouvrez un atelier, partagez le code, le réseau se synchronise en temps réel avec présence et chat.',
    },
    {
      icon: Cpu,
      title: '11 agents exécutables',
      body: 'Théo, Nora, Équivalence, Impéda, Bobines, Sources, Labo, Hub, Dipôles, Volt, Mentor. Chacun calcule sur le serveur, sans clé d’API.',
    },
    {
      icon: Cloud,
      title: 'Historique Supabase',
      body: 'Comptes, montages et versions conservés. Revenez sur un projet, retrouvez ses résultats et ses collaborateurs.',
    },
    {
      icon: FileCode2,
      title: 'Export PNG · SVG · HTML · JSON',
      body: 'Cartouche de résultats intégré au dessin, rapport Markdown et invitation PNG avec code d’atelier.',
    },
  ];

  const method = [
    { step: '01', title: 'Poser', body: 'Tracez le montage et posez la masse ainsi que les bornes A / B du dipôle à modéliser.', icon: CircuitBoard },
    { step: '02', title: 'Résoudre', body: 'Le solveur construit la matrice MNA, fusionne les nœuds et résout le système complexe.', icon: Gauge },
    { step: '03', title: 'Extraire', body: 'Tension à vide, injection de courant de test, court-circuit : U_th, Z_th et I_N apparaissent.', icon: LineChart },
    { step: '04', title: 'Partager', body: 'Enregistrez l’historique, invitez un binôme avec un code à 5 chiffres, exportez le rapport.', icon: Share2 },
  ];

  return (
    <div className="cover relative">
      {/* ================================================================= HERO */}
      <section className="relative isolate overflow-hidden">
        {/* La lumière de la référence : la dalle incandescente, éteinte sur la
            gauche pour laisser respirer le texte, puis un voile de nuit. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* calage : la dalle occupe le tiers droit, son arête tombe vers 68 %
              de la largeur, loin de la colonne de texte */}
          <div className="absolute inset-y-0 left-0 right-[-16%] sm:left-[26%] lg:left-[32%]">
            <Image
              src="/media/cover-beam.jpg"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-[44%_50%] opacity-75"
            />
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(var(--ink-950)/0.78)_0%,rgb(var(--ink-950)/0.18)_36%,rgb(var(--ink-950)/0.66)_80%,rgb(var(--ink-950))_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--ink-950))_0%,rgb(var(--ink-950)/0.9)_30%,rgb(var(--ink-950)/0.3)_56%,transparent_76%)]" />
          {/* sur téléphone le texte occupe toute la largeur : on remonte le voile */}
          <div className="absolute inset-0 bg-ink-950/55 sm:bg-ink-950/0" />
        </div>
        <div aria-hidden className="cover-floor" />

        {/* architecture : quelques blocs pâles et une baie lointaine */}
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden opacity-70 md:block">
          <div className="cover-block" style={{ left: '1.5%', bottom: '11%', width: '21%', height: '12%' }} />
          <div className="cover-block" style={{ left: '6%', bottom: '20%', width: '12%', height: '7%', opacity: 0.85 }} />
          <div className="cover-block" style={{ left: '24%', bottom: '8%', width: '13%', height: '9%', opacity: 0.7 }} />
          <div className="cover-block" style={{ left: '11%', bottom: '26%', width: '3.2%', height: '16%', opacity: 0.9 }} />
          <div className="cover-slit" style={{ left: '12.2%', bottom: '30%', height: '7.5%' }} />
        </div>

        <div aria-hidden className="cover-grain" />

        <div className="relative mx-auto grid max-w-[1500px] items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.02fr_.98fr] lg:gap-16 lg:pb-24">
          <div className="animate-fade-up">
            <p className="cover-kicker">
              <span className="cover-tick" />
              Laboratoire · calcul en direct
            </p>

            <h1 className="mt-6 text-balance text-[clamp(2.35rem,5.2vw,4.15rem)] font-semibold leading-[0.98] tracking-[-0.025em] text-fg">
              Un montage sur la grille,
              <br />
              son équivalent
              <br />
              <span className="cover-word">Thévenin / Norton</span> calculé pour de vrai.
            </h1>

            <p className="mt-6 max-w-xl text-[14.5px] leading-relaxed text-fg-soft">
              Northev Spark reconstruit le geste du laboratoire : posez vos dipôles sur une grille aimantée,
              visualisez les électrons, puis laissez l’analyse nodale modifiée extraire
              <span className="font-mono text-[13px] text-fg"> U_th, Z_th et I_N </span>
              avec vérification croisée par court-circuit. Travaillez à plusieurs avec un code à 5 chiffres.
            </p>

            {/* Trois actions, trois niveaux : une entrée principale, une porte
                secondaire, un lien de service. */}
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/studio" className="cover-btn group">
                <Zap size={16} className="shrink-0" />
                Ouvrir le studio
                <ArrowRight size={15} className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link href="/bibliotheque" className="cover-btn-ghost">
                <Layers size={15} className="shrink-0 text-[#ffb877]" />
                {TEMPLATES.length} montages
              </Link>
              <Link
                href="/agents"
                className="group inline-flex h-12 items-center gap-1.5 px-1 text-[13px] font-medium text-fg-soft transition hover:text-fg"
              >
                <Sparkles size={14} className="text-[#ff8a3c]" />
                Agents IA
                <ArrowRight size={13} className="opacity-70 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>

            <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.16em] text-fg-mute">
              Sans installation <span className="mx-1.5 text-fg-mute/40">·</span> aucune clé d’API
              <span className="mx-1.5 text-fg-mute/40">·</span> recoupé par court-circuit
            </p>

            <dl className="mt-10 grid max-w-xl grid-cols-3 border-t border-line/80">
              {[
                { label: 'Moteur', value: 'MNA exact', sub: 'continu / sinusoïdal' },
                { label: 'Montages', value: String(TEMPLATES.length), sub: 'validés analytiquement' },
                { label: 'Collaboratif', value: '5 chiffres', sub: 'code d’atelier' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="px-4 py-4 first:pl-0 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-line/60"
                >
                  <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-mute">{item.label}</dt>
                  <dd className="mt-2 text-[17px] font-semibold leading-none tracking-tight text-fg">{item.value}</dd>
                  <dd className="mt-1.5 text-[10.5px] leading-tight text-fg-mute">{item.sub}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* l'aperçu se découpe sur la lumière */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-8 -z-10 rounded-[6px] bg-[radial-gradient(58%_58%_at_58%_38%,rgba(255,106,43,0.22),transparent_72%)] blur-2xl"
            />
            <HeroEquivalent
              vth={hero.vth}
              rth={hero.rth}
              inorton={hero.inorton}
              check={hero.check}
              values={hero.values}
              href={`/studio?template=${heroTemplate.slug}`}
            />
          </div>
        </div>
      </section>

      {/* =========================================================== MONTAGES */}
      <section className="relative border-t border-line/70">
        <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="cover-kicker">
                <span className="cover-tick" />
                01 — bibliothèque
              </p>
              <h2 className="mt-3 text-[clamp(1.5rem,2.6vw,2.1rem)] font-semibold tracking-[-0.02em]">
                Quinze montages, quinze équivalents calculés
              </h2>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-fg-soft">
                Chaque tuile est un montage réel, résolu par le moteur : la valeur affichée est calculée au chargement
                de la page, pas décorative.
              </p>
            </div>
            <Link href="/bibliotheque" className="cover-btn-ghost h-10 text-[12.5px]">
              Les {TEMPLATES.length} montages <ArrowRight size={13} />
            </Link>
          </div>

          <div className="cover-rule mt-8" />

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {tiles.map((item) => (
              <Link
                key={item.template.slug}
                href={`/studio?template=${item.template.slug}`}
                className="cover-card group flex flex-col justify-between overflow-hidden p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-fg-mute">
                    {FAMILY_LABEL[item.template.family]}
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-fg-mute/60">
                    {item.template.regime}
                  </span>
                </div>
                <div className="my-4 flex justify-center">
                  <div className="opacity-90 transition duration-500 group-hover:opacity-100">
                    <TileGlyph
                      shape={item.template.shape}
                      accent={glyphAccent(item.template.family)}
                      kind={glyphKind(item.template.slug)}
                      size={84}
                      variant="iec"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-[12.5px] font-semibold leading-tight text-fg">{item.template.title}</p>
                  <p className="mt-1 truncate text-[10.5px] text-fg-mute">{item.template.subtitle}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-2 font-mono text-[9.5px]">
                    <span className="text-[#ffb877]">U_th {item.vth}</span>
                    <span className="text-fg-mute">Z_th {item.rth}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ MOTEUR */}
      <section className="relative overflow-hidden border-t border-line/70">
        <div aria-hidden className="cover-floor" style={{ opacity: 0.5 }} />
        <div aria-hidden className="cover-grain" />
        <div className="relative mx-auto max-w-[1500px] px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="cover-kicker">
                <span className="cover-tick" />
                02 — le studio
              </p>
              <h2 className="mt-3 text-[clamp(1.5rem,2.6vw,2.1rem)] font-semibold tracking-[-0.02em]">
                Un laboratoire, pas une maquette
              </h2>
            </div>
            <p className="max-w-md text-[12.5px] leading-relaxed text-fg-mute">
              Tout ce qui suit tourne dans la même page : la grille, le solveur, la visio et les exports.
            </p>
          </div>

          <div className="mt-8 grid gap-x-12 md:grid-cols-2">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="group flex gap-4 border-t border-line/70 py-5 transition-colors hover:border-[#ff8a3c]/50"
                >
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-line/80 bg-ink-850 text-[#ff9b5c] transition-colors group-hover:border-[#ff8a3c]/50 group-hover:text-[#ffb877]">
                    <Icon size={16} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[9px] tracking-[0.18em] text-fg-mute/70">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-[14.5px] font-semibold tracking-tight text-fg">{feature.title}</h3>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg-soft">{feature.body}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================ MÉTHODE */}
      <section className="relative border-t border-line/70">
        <div className="mx-auto max-w-[1500px] px-4 py-16 sm:px-6">
          <p className="cover-kicker">
            <span className="cover-tick" />
            03 — méthode
          </p>
          <h2 className="mt-3 max-w-2xl text-[clamp(1.5rem,2.6vw,2.1rem)] font-semibold tracking-[-0.02em]">
            Du schéma au modèle équivalent, sans boîte noire
          </h2>

          <div className="mt-10 grid gap-px border-t border-line/70 sm:grid-cols-2 lg:grid-cols-4">
            {method.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="group relative border-line/70 py-6 pr-6 [&:not(:last-child)]:border-r-0 lg:[&:not(:last-child)]:border-r"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[26px] font-light leading-none tracking-tight text-line transition-colors group-hover:text-[#ff8a3c]">
                      {item.step}
                    </span>
                    <Icon size={15} className="text-fg-mute transition-colors group-hover:text-[#ffb877]" />
                  </div>
                  <h3 className="mt-4 text-[14px] font-semibold tracking-tight text-fg">{item.title}</h3>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-fg-mute">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================ CTA */}
      <section className="relative isolate overflow-hidden border-t border-line/70">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* la même dalle, vue depuis l'autre côté */}
          <div className="absolute inset-y-0 left-[38%] right-0">
            <Image
              src="/media/cover-beam-sm.jpg"
              alt=""
              fill
              sizes="100vw"
              style={{ transform: 'scaleX(-1)' }}
            className="object-cover object-[52%_50%] opacity-55"
            />
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(var(--ink-950)/0.9)_0%,rgb(var(--ink-950)/0.42)_44%,rgb(var(--ink-950)/0.92)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--ink-950)/0.96)_0%,rgb(var(--ink-950)/0.55)_46%,transparent_78%)]" />
          <div className="absolute inset-0 bg-ink-950/50 sm:bg-ink-950/0" />
        </div>
        <div aria-hidden className="cover-floor" style={{ opacity: 0.8 }} />
        <div aria-hidden className="cover-grain" />
        <div className="relative mx-auto flex max-w-[1500px] flex-col items-start justify-between gap-8 px-4 py-20 sm:px-6 lg:flex-row lg:items-end">
          <div>
            <p className="cover-kicker">
              <span className="cover-tick" />
              commencer
            </p>
            <h2 className="mt-4 max-w-2xl text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.02] tracking-[-0.025em]">
              Votre prochain TP commence
              <br />
              sur une grille.
            </h2>
            <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-fg-soft">
              Créez un compte gratuit, retrouvez vos montages dans l’historique et invitez votre binôme avec un code à
              cinq chiffres. Aucune installation, aucun plugin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/compte?mode=inscription" className="cover-btn group">
              Créer mon compte
              <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link href="/studio?template=hub-equivalence" className="cover-btn-ghost">
              Tester le hub complet
              <ArrowUpRight size={14} className="text-[#ffb877]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Le bandeau « bâti avec » est monté une seule fois, dans le pied de page
          (components/shell/SiteFooter.tsx) : il suit donc toutes les pages. */}
    </div>
  );
}
