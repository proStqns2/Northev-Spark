'use client';

import { useState } from 'react';
// import explicite : le rendu de test (react-dom/server via tsx) n'applique pas
// la transformation JSX automatique de Next.
import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, BadgeCheck, CircuitBoard, Sigma } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Aperçu du hero : le montage d'entrée (diviseur E–R₁–R₂) **et** son schéma
 * équivalent, côte à côte, avec le choix Thévenin / Norton.
 *
 * Pourquoi un schéma dessiné à la main plutôt que la vignette du canvas ?
 * Parce que le hero doit montrer *le résultat* du produit — un dipôle
 * équivalent à deux bornes — et qu'à 260 px la vignette du studio ne laissait
 * lire ni les dipôles ni les nœuds. Ici chaque symbole est normalisé (résistance
 * en rectangle CEI, source en pile à deux plaques, source de courant en cercle
 * fléché), les cotes sont en pointillés et les bornes A / B restent ouvertes :
 * c'est le même dessin que le cartouche d'export, en plus grand.
 *
 * Les valeurs affichées viennent du moteur (elles sont calculées à la
 * construction de la page), pas d'une maquette figée.
 */

const WIRE = 'rgb(226 214 199 / 0.42)';
const INK = 'rgb(var(--ink-950) / 0.94)';
const MUTE = 'rgb(var(--fg-mute))';
const SOFT = 'rgb(var(--fg-soft))';
/* palette du faisceau : métal pâle, braise, or */
const METAL = '#f0e9e0';
const EMBER = '#ff7a2b';
const GOLD = '#ffc98a';
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

/* ------------------------------------------------ briques de dessin (SVG) */

function Label({
  x,
  y,
  children,
  anchor = 'middle',
  size = 8,
  fill = SOFT,
  spacing,
}: {
  x: number;
  y: number;
  children: string;
  anchor?: 'start' | 'middle' | 'end';
  size?: number;
  fill?: string;
  spacing?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={size}
      fontFamily={MONO}
      fill={fill}
      letterSpacing={spacing}
      dominantBaseline="middle"
    >
      {children}
    </text>
  );
}

/** résistance normalisée : rectangle CEI, jamais un simple trait */
function Resistor({
  cx,
  cy,
  vertical = false,
  color = METAL,
}: {
  cx: number;
  cy: number;
  vertical?: boolean;
  color?: string;
}) {
  return (
    <g>
      <rect
        x={vertical ? cx - 8 : cx - 17}
        y={vertical ? cy - 17 : cy - 8}
        width={vertical ? 16 : 34}
        height={vertical ? 34 : 16}
        rx={2}
        fill={INK}
        stroke={color}
        strokeWidth={1.6}
      />
      <rect
        x={vertical ? cx - 4 : cx - 13}
        y={vertical ? cy - 13 : cy - 4}
        width={vertical ? 8 : 26}
        height={vertical ? 26 : 8}
        rx={1}
        fill={color}
        opacity={0.08}
      />
    </g>
  );
}

/** source de tension : pile à deux plaques, la longue porte le + */
function Battery({ cx, cy, color = EMBER }: { cx: number; cy: number; color?: string }) {
  return (
    <g stroke={color} strokeLinecap="round" fill="none">
      <line x1={cx - 9} y1={cy - 3.5} x2={cx + 9} y2={cy - 3.5} strokeWidth={1.8} />
      <line x1={cx - 4.5} y1={cy + 3.5} x2={cx + 4.5} y2={cy + 3.5} strokeWidth={2.4} />
      <line x1={cx} y1={cy - 16} x2={cx} y2={cy - 3.5} strokeWidth={1.4} opacity={0.9} />
      <line x1={cx} y1={cy + 3.5} x2={cx} y2={cy + 16} strokeWidth={1.4} opacity={0.9} />
      <circle cx={cx + 13} cy={cy - 8} r={0.9} fill={color} stroke="none" opacity={0.8} />
      <line x1={cx + 11} y1={cy - 8} x2={cx + 15} y2={cy - 8} strokeWidth={1.2} />
      <line x1={cx + 13} y1={cy - 10} x2={cx + 13} y2={cy - 6} strokeWidth={1.2} />
    </g>
  );
}

/** source de courant : cercle + flèche, le courant monte vers A */
function CurrentSource({ cx, cy, color = GOLD }: { cx: number; cy: number; color?: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={14} fill={INK} stroke={color} strokeWidth={1.7} />
      <line x1={cx} y1={cy + 7} x2={cx} y2={cy - 7} stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <path d={`M ${cx - 3.6} ${cy - 3} L ${cx} ${cy - 8} L ${cx + 3.6} ${cy - 3}`} fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** borne ouverte : c'est ce qui fait « dipôle » et non « boucle fermée » */
function Terminal({ x, y, name }: { x: number; y: number; name: string }) {
  return (
    <g>
      <line x1={x - 22} y1={y} x2={x - 3.6} y2={y} stroke={WIRE} strokeWidth={1.5} strokeLinecap="round" />
      <circle cx={x} cy={y} r={3.6} fill={INK} stroke={METAL} strokeWidth={1.5} />
      <Label x={x + 7} y={y} anchor="start" size={8.2} fill={METAL}>
        {name}
      </Label>
    </g>
  );
}

function Ground({ x, y }: { x: number; y: number }) {
  return (
    <g stroke={WIRE} strokeLinecap="round" strokeWidth={1.5}>
      <line x1={x} y1={y} x2={x} y2={y + 9} />
      <line x1={x - 8} y1={y + 9} x2={x + 8} y2={y + 9} />
      <line x1={x - 5} y1={y + 13} x2={x + 5} y2={y + 13} strokeWidth={1.3} />
      <line x1={x - 2} y1={y + 17} x2={x + 2} y2={y + 17} strokeWidth={1.2} />
    </g>
  );
}

/* ------------------------------------------------------------------ panneau */

export type HeroEquivalentProps = {
  /** tension à vide formatée, ex. « 6 V » */
  vth: string;
  /** résistance équivalente formatée, ex. « 500 Ω » */
  rth: string;
  /** courant de Norton formaté, ex. « 12 mA » */
  inorton: string;
  /** écart de vérification par court-circuit, ex. « 0,0 % » */
  check: string;
  /** valeurs du montage source */
  values: { e: string; r1: string; r2: string };
  /** lien du studio sur ce montage */
  href: string;
  /** onglet ouvert au premier rendu (sert à l'aperçu de contrôle) */
  initialModel?: 'thevenin' | 'norton';
};

export function HeroEquivalent({
  vth,
  rth,
  inorton,
  check,
  values,
  href,
  initialModel = 'thevenin',
}: HeroEquivalentProps) {
  const [model, setModel] = useState<'thevenin' | 'norton'>(initialModel);
  const norton = model === 'norton';

  const cells = [
    { key: 'U_th', value: vth, tone: 'text-[#ffb877]', active: !norton, hint: 'à vide' },
    { key: norton ? 'R_N' : 'R_th', value: rth, tone: 'text-[#f0e9e0]', active: true, hint: 'dipôle éteint' },
    { key: 'I_N', value: inorton, tone: 'text-[#ff9b5c]', active: norton, hint: 'court-circuit' },
  ];

  return (
    <div className="cover-card group relative overflow-hidden">
      {/* liseré supérieur : la seule « décoration » du panneau */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff7a2b]/70 to-transparent" />

      {/* ------------------------------------------------------- barre de titre */}
      <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff5a10]/80" />
            <span className="h-2 w-2 rounded-full bg-[#ff9b5c]/70" />
            <span className="h-2 w-2 rounded-full bg-[#c9bfb2]/50" />
          </span>
          <span className="ml-1 truncate font-mono text-[10.5px] text-fg-mute">
            diviseur-thevenin.circ <span className="text-fg-mute/50">·</span> A/B
          </span>
        </div>
        <span className="chip shrink-0 border-[#ff8a3c]/35 bg-[#ff7a2b]/10 text-[10px] text-[#ffc98a]">
          <span className="h-1 w-1 animate-pulse rounded-full bg-[#ff7a2b]" /> en direct
        </span>
      </div>

      {/* ---------------------------------------------------------- les onglets */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        <div className="flex items-center gap-1.5">
          <Sigma size={12} className="text-fg-mute" />
          <span className="label-xs">modèle équivalent</span>
        </div>
        <div
          role="tablist"
          aria-label="Modèle équivalent"
          className="flex items-center gap-0.5 rounded-lg border border-line/70 bg-ink-950/70 p-0.5"
        >
          {(
            [
              { id: 'thevenin', label: 'Thévenin' },
              { id: 'norton', label: 'Norton' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={model === tab.id}
              onClick={() => setModel(tab.id)}
              className={cn(
                'rounded-[6px] px-2.5 py-1 font-mono text-[10.5px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff8a3c]/50',
                model === tab.id
                  ? 'bg-[#ff7a2b]/15 text-[#ffc98a] shadow-[inset_0_0_0_1px_rgba(255,122,43,.35)]'
                  : 'text-fg-mute hover:bg-ink-800/70 hover:text-fg-soft',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ---------------------------------------------------------- le schéma */}
      <div
        role="tabpanel"
        aria-label={`Schéma équivalent ${norton ? 'Norton' : 'Thévenin'}`}
        className="canvas-grid relative mx-3.5 mt-2.5 overflow-x-auto overflow-y-hidden rounded-xl border border-line/50 bg-ink-950/60"
      >
        <svg
          viewBox="0 0 540 268"
          className="block h-auto w-full min-w-[460px]"
          role="img"
          aria-label={`Montage diviseur de tension et son équivalent ${norton ? 'Norton' : 'Thévenin'}`}
        >
          <defs>
            <marker id="hero-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0.6 L 7 4 L 0 7.4 z" fill={METAL} opacity={0.65} />
            </marker>
          </defs>

          {/* titre des deux blocs */}
          <Label x={58} y={30} anchor="start" size={7.2} fill={MUTE} spacing="0.16em">
            MONTAGE
          </Label>
          <Label x={58} y={44} anchor="start" size={8.4} fill={SOFT}>
            diviseur R₁–R₂
          </Label>
          <Label x={336} y={30} anchor="start" size={7.2} fill={MUTE} spacing="0.16em">
            ÉQUIVALENT
          </Label>
          <Label x={448} y={44} anchor="end" size={9} fill={norton ? GOLD : EMBER}>
            {norton ? 'Norton' : 'Thévenin'}
          </Label>

          {/* --- circulation du courant, dessinée derrière les symboles */}
          <path
            d="M 58 84 H 164 V 222 H 58 Z"
            fill="none"
            stroke={METAL}
            strokeWidth={1.6}
            strokeDasharray="2 12"
            opacity={0.32}
            className="animate-dash"
          />

          {/* --- fils du montage */}
          <g fill="none" stroke={WIRE} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M 58 84 H 94" />
            <path d="M 128 84 H 164" />
            <path d="M 164 84 V 136" />
            <path d="M 164 170 V 222" />
            <path d="M 58 84 V 137" />
            <path d="M 58 169 V 222" />
            <path d="M 58 222 H 164" />
          </g>

          <Resistor cx={111} cy={84} />
          <Resistor cx={164} cy={153} vertical />
          <Battery cx={58} cy={153} />
          <Ground x={111} y={222} />

          <Label x={111} y={68} size={8.4} fill={METAL}>
            {`R₁ = ${values.r1}`}
          </Label>
          <Label x={164} y={124} size={8.4} fill={METAL}>
            {`R₂ = ${values.r2}`}
          </Label>
          <Label x={72} y={161} anchor="start" size={8.4} fill={EMBER}>
            {`E = ${values.e}`}
          </Label>

          {/* nœuds de sortie + bornes */}
          <circle cx={164} cy={84} r={2.4} fill={SOFT} />
          <circle cx={164} cy={222} r={2.4} fill={SOFT} />
          <Terminal x={186} y={84} name="A" />
          <Terminal x={186} y={222} name="B" />

          {/* --- le signe d'équivalence */}
          <g opacity={0.5}>
            <line x1={206} y1={153} x2={228} y2={153} stroke={METAL} strokeWidth={1.2} strokeDasharray="3 4" />
            <line x1={272} y1={153} x2={318} y2={153} stroke={METAL} strokeWidth={1.2} strokeDasharray="3 4" />
          </g>
          <rect x={230} y={139} width={40} height={28} rx={8} fill={INK} stroke={METAL} strokeOpacity={0.35} strokeWidth={1.2} />
          <text x={250} y={153} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontFamily={MONO} fill={METAL} opacity={0.9}>
            ≡
          </text>
          <Label x={250} y={178} size={6.8} fill={MUTE} spacing="0.14em">
            MNA
          </Label>

          {/* --- schéma équivalent */}
          <g fill="none" stroke={WIRE} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            {norton ? (
              <>
                <path d="M 336 84 H 448" />
                <path d="M 336 84 V 139" />
                <path d="M 336 167 V 222" />
                <path d="M 336 222 H 448" />
                <path d="M 448 84 V 136" />
                <path d="M 448 170 V 222" />
              </>
            ) : (
              <>
                <path d="M 336 84 V 137" />
                <path d="M 336 169 V 222" />
                <path d="M 336 222 H 448" />
                <path d="M 336 84 H 375" />
                <path d="M 409 84 H 448" />
                <path d="M 448 84 V 222" />
              </>
            )}
          </g>

          {norton ? (
            <>
              <CurrentSource cx={336} cy={153} />
              <Resistor cx={448} cy={153} vertical color={METAL} />
              <Label x={366} y={161} anchor="start" size={8.4} fill={GOLD}>
                {`I_N = ${inorton}`}
              </Label>
              <Label x={436} y={118} anchor="end" size={8.4} fill={METAL}>
                {`R_N = ${rth}`}
              </Label>
            </>
          ) : (
            <>
              <Battery cx={336} cy={153} />
              <Resistor cx={392} cy={84} color={METAL} />
              <Label x={350} y={161} anchor="start" size={8.4} fill={EMBER}>
                {`U_th = ${vth}`}
              </Label>
              <Label x={392} y={68} size={8.4} fill={METAL}>
                {`R_th = ${rth}`}
              </Label>
            </>
          )}

          <circle cx={448} cy={84} r={2.4} fill={SOFT} />
          <circle cx={448} cy={222} r={2.4} fill={SOFT} />
          <Terminal x={470} y={84} name="A" />
          <Terminal x={470} y={222} name="B" />

          {/* --- cote de la tension de sortie */}
          <g>
            <line
              x1={489}
              y1={88}
              x2={489}
              y2={218}
              stroke={METAL}
              strokeWidth={1}
              strokeDasharray="3 4"
              opacity={0.6}
              markerStart="url(#hero-arrow)"
              markerEnd="url(#hero-arrow)"
            />
            <text
              x={500}
              y={153}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={7.8}
              fontFamily={MONO}
              fill={METAL}
              opacity={0.75}
              transform="rotate(-90 500 153)"
            >
              U_AB
            </text>
          </g>
        </svg>
      </div>

      {/* ---------------------------------------------------------- les valeurs */}
      <div className="mt-2.5 grid grid-cols-3 divide-x divide-line/60 border-y border-line/60">
        {cells.map((cell) => (
          <div
            key={cell.key}
            className={cn(
              'relative px-3 py-2 transition',
              cell.active ? 'bg-ink-850/40' : 'bg-transparent',
            )}
          >
            <span
              className={cn(
                'absolute inset-x-0 top-0 h-px transition',
                cell.active ? 'bg-gradient-to-r from-transparent via-current to-transparent opacity-60' : 'opacity-0',
                cell.tone,
              )}
            />
            <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-fg-mute">
              {cell.key} <span className="normal-case tracking-normal text-fg-mute/70">· {cell.hint}</span>
            </p>
            <p className={cn('mt-0.5 font-mono text-[13.5px] leading-none', cell.active ? cell.tone : 'text-fg-soft')}>
              {cell.value}
            </p>
          </div>
        ))}
      </div>

      {/* ------------------------------------------------------------ le pied */}
      <div className="flex flex-wrap items-center gap-1.5 px-3.5 py-2.5">
        <span className="chip gap-1 text-[10px] text-fg-soft">
          <CircuitBoard size={10} className="text-[#ffb877]" /> E = {values.e}
        </span>
        <span className="chip text-[10px] text-fg-soft">
          R₁ = R₂ = {values.r1}
        </span>
        <span className="chip gap-1 border-[#ffb877]/25 bg-[#ffb877]/[0.07] text-[10px] text-[#ffd9b0]">
          <BadgeCheck size={10} /> court-circuit · {check}
        </span>
        <Link
          href={href}
          className="ml-auto flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-[#ffb877] transition hover:bg-[#ff7a2b]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff8a3c]/50"
        >
          ouvrir <ArrowUpRight size={11} />
        </Link>
      </div>
    </div>
  );
}
