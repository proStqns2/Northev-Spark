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

  const showcase = TEMPLATES.slice(0, 5).map((t) => {
    const doc = t.build();
    const eq = cachedEquivalent(doc);
    return {
      template: t,
      doc,
      vth: eq.ok ? formatPhasor(eq.vth) : '—',
      rth: eq.ok ? formatSI(abs(eq.rth), 'Ω') : '—',
    };
  });

  const rowTwo = TEMPLATES.slice(5, 10).map((t) => {
    const doc = t.build();
    const eq = cachedEquivalent(doc);
    return {
      template: t,
      doc,
      vth: eq.ok ? formatPhasor(eq.vth) : '—',
      rth: eq.ok ? formatSI(abs(eq.rth), 'Ω') : '—',
    };
  });

  return (
    <div className="relative overflow-hidden">
      {/* ------------------------------------------------------------------ HERO */}
      <section className="relative mx-auto max-w-[1500px] px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-radial" />
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_.95fr]">
          <div className="animate-fade-up">
            <span className="chip border-spark-cyan/40 bg-spark-cyan/[0.08] text-spark-cyan">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-spark-cyan" />
              Studio d’électrotechnique · collaboration temps réel
            </span>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.04] tracking-tight sm:text-5xl lg:text-[58px]">
              Un montage sur la grille,
              <br />
              son équivalent{' '}
              <span className="bg-gradient-to-r from-spark-cyan via-spark-blue to-spark-violet bg-clip-text text-transparent glow-text">
                Thévenin / Norton
              </span>
              <br />
              calculé pour de vrai.
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-fg-soft">
              Northev Spark reconstruit le geste du laboratoire : posez vos dipôles sur une grille aimantée,
              visualisez les électrons, puis laissez l’analyse nodale modifiée extraire
              <span className="text-fg"> U_th, Z_th et I_N </span>
              avec vérification croisée par court-circuit. Travaillez à plusieurs avec un code à 5 chiffres.
            </p>

            {/* Trois actions, deux niveaux : une entrée principale, puis un
                groupe compact pour les deux portes secondaires. Les bordures
                mitoyennes remplacent trois boutons flottants de même poids. */}
            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
              <Link
                href="/studio"
                className="btn btn-primary group h-11 gap-2.5 px-5 text-[14px] shadow-glow-sm"
              >
                <Zap size={16} className="shrink-0" />
                Ouvrir le studio
                <ArrowRight size={15} className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <div className="flex items-stretch divide-x divide-line/60 overflow-hidden rounded-xl border border-line/70 bg-ink-900/60">
                <Link
                  href="/bibliotheque"
                  className="flex h-11 items-center gap-2 px-3.5 text-[12.5px] font-medium text-fg-soft transition hover:bg-ink-800/80 hover:text-fg"
                >
                  <Layers size={14} className="shrink-0 text-spark-cyan" />
                  {TEMPLATES.length} montages
                </Link>
                <Link
                  href="/agents"
                  className="flex h-11 items-center gap-2 px-3.5 text-[12.5px] font-medium text-fg-soft transition hover:bg-ink-800/80 hover:text-fg"
                >
                  <Sparkles size={14} className="shrink-0 text-spark-violet" />
                  Agents IA
                  <ArrowRight size={12} className="shrink-0 opacity-50" />
                </Link>
              </div>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-fg-mute">
              <span>Sans installation</span>
              <span className="text-fg-mute/40">·</span>
              <span>aucune clé d’API</span>
              <span className="text-fg-mute/40">·</span>
              <span>résultat recoupé par court-circuit</span>
            </p>

            <dl className="mt-9 grid max-w-xl grid-cols-3 border-t border-line/60">
              {[
                { label: 'Moteur', value: 'MNA exact', sub: 'contin. / sinusoïdal' },
                { label: 'Montages', value: String(TEMPLATES.length), sub: 'validés analytiquement' },
                { label: 'Collaboratif', value: '5 chiffres', sub: 'code d’atelier' },
              ].map((item) => (
                <div key={item.label} className="px-4 py-4 first:pl-0 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-line/50">
                  <dt className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-fg-mute">
                    {item.label}
                  </dt>
                  <dd className="mt-1.5 text-[17px] font-semibold leading-none tracking-tight text-fg">
                    {item.value}
                  </dd>
                  <dd className="mt-1 text-[10.5px] leading-tight text-fg-mute">{item.sub}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* aperçu : le montage *et* son équivalent, calculés par le moteur */}
          <div className="animate-fade-up [animation-delay:120ms]">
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

      {/* --------------------------------------------------------- BIBLIOTHÈQUE */}
      <section className="mx-auto max-w-[1500px] px-4 pb-14 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-xs">Bibliothèque de montages</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Dix montages, dix équivalents calculés
            </h2>
            <p className="mt-1 max-w-2xl text-[13px] text-fg-soft">
              Chaque tuile est un montage réel, résolu par le moteur : la valeur affichée est calculée au chargement de
              la page, pas décorative.
            </p>
          </div>
          <Link href="/bibliotheque" className="btn btn-sm">
            Les {TEMPLATES.length} montages <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {showcase.map((item) => (
            <Link
              key={item.template.slug}
              href={`/studio?template=${item.template.slug}`}
              className="group panel card-hover overflow-hidden"
            >
              <div className="relative flex h-32 items-center justify-center border-b border-line/50 bg-ink-950/60">
                <div className="scale-90 transition duration-500 group-hover:scale-100">
                  <TileGlyph
                    shape={item.template.shape}
                    accent={item.template.accent}
                    kind={
                      item.template.family === 'impedances'
                        ? 'inductor'
                        : item.template.family === 'sources'
                          ? 'isource'
                          : item.template.family === 'dipoles'
                            ? 'resistor'
                            : 'vsource'
                    }
                    size={92}
                    variant="iec"
                  />
                </div>
                <span className="absolute right-2 top-2 rounded border border-line/60 bg-ink-900/80 px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-wider text-fg-mute">
                  {FAMILY_LABEL[item.template.family]}
                </span>
              </div>
              <div className="p-3">
                <p className="text-[12.5px] font-semibold leading-tight">{item.template.title}</p>
                <p className="mt-0.5 flex items-baseline gap-1 text-[10.5px] text-fg-mute">
                  <span className="truncate">{item.template.subtitle}</span>
                  <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-wider text-fg-mute/70">
                    {item.template.regime}
                  </span>
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-line/40 pt-2 font-mono text-[9.5px]">
                  <span className="text-spark-cyan">U_th {item.vth}</span>
                  <span className="text-fg-mute">Z_th {item.rth}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {rowTwo.map((item) => (
            <Link
              key={item.template.slug}
              href={`/studio?template=${item.template.slug}`}
              className="group panel card-hover overflow-hidden"
            >
              <div className="relative flex h-32 items-center justify-center border-b border-line/50 bg-ink-950/60">
                <div className="scale-90 transition duration-500 group-hover:scale-100">
                  <TileGlyph
                    shape={item.template.shape}
                    accent={item.template.accent}
                    kind={
                      item.template.family === 'sources'
                        ? 'vsource'
                        : item.template.family === 'labo'
                          ? 'resistor'
                          : item.template.family === 'ponts'
                            ? 'resistor'
                            : 'capacitor'
                    }
                    size={92}
                    variant="iec"
                  />
                </div>
                <span className="absolute right-2 top-2 rounded border border-line/60 bg-ink-900/80 px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-wider text-fg-mute">
                  {FAMILY_LABEL[item.template.family]}
                </span>
              </div>
              <div className="p-3">
                <p className="text-[12.5px] font-semibold leading-tight">{item.template.title}</p>
                <p className="mt-0.5 flex items-baseline gap-1 text-[10.5px] text-fg-mute">
                  <span className="truncate">{item.template.subtitle}</span>
                  <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-wider text-fg-mute/70">
                    {item.template.regime}
                  </span>
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-line/40 pt-2 font-mono text-[9.5px]">
                  <span className="text-spark-cyan">U_th {item.vth}</span>
                  <span className="text-fg-mute">Z_th {item.rth}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------- FEATURES */}
      <section className="mx-auto max-w-[1500px] px-4 pb-16 sm:px-6">
        {/* la grille de cartes n'avait aucun titre : on ouvre la section comme
            les autres, sinon six cartes arrivent sans annonce. */}
        <div className="mb-5 border-t border-line/40 pt-10">
          <p className="label-xs">Ce que fait le studio</p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">Un laboratoire, pas une maquette</h2>
            <p className="max-w-md text-[12.5px] leading-relaxed text-fg-mute">
              Tout ce qui suit tourne dans la même page : la grille, le solveur, la visio et les exports.
            </p>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {[
            {
              icon: CircuitBoard,
              title: 'Grille de montage magnétique',
              body: 'Palette de 13 dipôles, accrochage aux nœuds, rotation, inversion, interrupteurs. Les fils fusionnent les nœuds automatiquement.',
              accent: 'text-spark-cyan',
            },
            {
              icon: Sigma,
              title: 'MNA complexe, vérifié',
              body: 'Analyse nodale modifiée en continu et en sinusoïdal. Chaque équivalent est recoupé par un court-circuit simulé entre A et B.',
              accent: 'text-spark-violet',
            },
            {
              icon: Users,
              title: 'Multiwork à 5 chiffres',
              body: 'Ouvrez un atelier, partagez le code, le réseau se synchronise en temps réel avec présence et chat.',
              accent: 'text-spark-amber',
            },
            {
              icon: Cpu,
              title: '11 agents exécutables',
              body: 'Théo, Nora, Équivalence, Impéda, Bobines, Sources, Labo, Hub, Dipôles, Volt, Mentor. Chacun calcule sur le serveur, sans clé d’API.',
              accent: 'text-spark-green',
            },
            {
              icon: Cloud,
              title: 'Historique Supabase',
              body: 'Comptes, montages et versions conservés. Revenez sur un projet, retrouvez ses résultats et ses collaborateurs.',
              accent: 'text-spark-blue',
            },
            {
              icon: FileCode2,
              title: 'Export PNG · SVG · HTML · JSON',
              body: 'Cartouche de résultats intégré au dessin, rapport Markdown et invitation PNG avec code d’atelier.',
              accent: 'text-spark-coral',
            },
          ].map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="panel p-5 transition hover:border-line">
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line/60 bg-ink-850 ${feature.accent}`}>
                  <Icon size={17} />
                </span>
                <h3 className="mt-3 text-[15px] font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg-soft">{feature.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------- MÉTHODE */}
      <section className="mx-auto max-w-[1500px] px-4 pb-20 sm:px-6">
        <div className="panel relative overflow-hidden p-6 sm:p-9">
          <div className="pointer-events-none absolute inset-0 bg-grid bg-grid-lg opacity-40" />
          <div className="relative">
            <p className="label-xs">Méthode intégrée</p>
            <h2 className="mt-1 max-w-2xl text-2xl font-semibold tracking-tight">
              Du schéma au modèle équivalent, sans boîte noire
            </h2>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { step: '01', title: 'Poser', body: 'Tracez le montage et posez la masse ainsi que les bornes A / B du dipôle à modéliser.', icon: CircuitBoard },
                { step: '02', title: 'Résoudre', body: 'Le solveur construit la matrice MNA, fusionne les nœuds et résout le système complexe.', icon: Gauge },
                { step: '03', title: 'Extraire', body: 'Tension à vide, injection de courant de test, court-circuit : U_th, Z_th et I_N apparaissent.', icon: LineChart },
                { step: '04', title: 'Partager', body: 'Enregistrez l’historique, invitez un binôme avec un code à 5 chiffres, exportez le rapport.', icon: Share2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="rounded-xl border border-line/60 bg-ink-950/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-spark-cyan">{item.step}</span>
                      <Icon size={14} className="text-fg-mute" />
                    </div>
                    <h3 className="mt-2 text-[14px] font-semibold">{item.title}</h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-fg-mute">{item.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------- CTA */}
      <section className="mx-auto max-w-[1500px] px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-spark-cyan/25 bg-gradient-to-br from-ink-900 via-ink-850 to-ink-900 p-8 sm:p-12">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-spark-cyan/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-spark-violet/10 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Votre prochain TP commence sur une grille.
              </h2>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-fg-soft">
                Créez un compte gratuit, retrouvez vos montages dans l’historique et invitez votre binôme avec un code
                à cinq chiffres. Aucune installation, aucun plugin.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/compte?mode=inscription" className="btn btn-primary">
                Créer mon compte <ArrowRight size={15} />
              </Link>
              <Link href="/studio?template=hub-equivalence" className="btn">
                Tester le hub complet
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Le bandeau « bâti avec » est monté une seule fois, dans le pied de page
          (components/shell/SiteFooter.tsx) : il suit donc toutes les pages. */}
    </div>
  );
}
