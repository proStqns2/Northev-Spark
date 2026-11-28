'use client';

import { useState } from 'react';
// import explicite : le rendu de test (react-dom/server via tsx) n'applique pas
// la transformation JSX automatique de Next.
import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { CircuitDoc } from '@/lib/engine/types';
import { formatSI } from '@/lib/engine/format';
import { cn } from '@/lib/utils';

/**
 * Assistant du studio.
 *
 * Deux actions, toutes deux *proposées* puis *validées* côté serveur :
 *  - « Schéma équivalent » : Gemini propose un montage équivalent, le serveur
 *    le recalcule avec le solveur et renvoie l'écart mesuré ;
 *  - « Rééquilibrer » : correction purement déterministe (aucun appel IA) qui
 *    répare bornes, masse, valeurs et sources mal branchées.
 *
 * Le panneau ne devine rien : il lit l'état de la porte (`/api/ai/status`) et
 * propose l'action qui débloque — activer le consentement, ou enregistrer une
 * clé personnelle. C'est ce qui manquait : avec une clé collée dans le compte,
 * l'écran affichait « désactivé sur ce serveur » sans issue.
 *
 * La clé ne transite jamais par ce composant en clair : elle est envoyée une
 * fois à `/api/profile/keys`, chiffrée (AES-256-GCM) et jamais relue.
 */

export interface AssistantStatus {
  enabled: boolean;
  configured: boolean;
  consented: boolean;
  signedIn?: boolean;
  ready: boolean;
  providers: { openai: boolean; gemini: boolean; openrouter: boolean };
  keySource: 'compte' | 'serveur' | 'aucune';
  switchedOff?: boolean;
  model?: string;
  reason?: string;
}

interface SchemaCheck {
  vthExpected: number;
  vthProposed: number;
  rthExpected: number;
  rthProposed: number;
  deviationPct: number;
  accepted: boolean;
}

interface SchemaResult {
  ok: boolean;
  doc?: CircuitDoc;
  explanation: string;
  model: string;
  check?: SchemaCheck;
  warning?: string;
  error?: string;
}

interface Fix {
  code: string;
  severity: 'correction' | 'conseil';
  message: string;
  componentId?: string;
}

interface BalanceResult {
  doc: CircuitDoc;
  fixes: Fix[];
  changed: boolean;
  status: { ok: boolean; error?: string; vth: number; rth: number; inorton: number };
  before: { ok: boolean; error?: string };
}

const SOURCE_LABEL: Record<AssistantStatus['keySource'], string> = {
  compte: 'clé de mon compte',
  serveur: 'clé du serveur',
  aucune: 'aucune clé',
};

export function GeminiHelp({
  doc,
  status,
  variant = 'modal',
  columns,
  onRefresh,
  onApply,
  onClose,
}: {
  doc: CircuitDoc;
  status: AssistantStatus | null;
  variant?: 'modal' | 'panel';
  /** nombre de colonnes des deux actions (2 par défaut en modale, 1 en colonne) */
  columns?: 1 | 2;
  onRefresh: () => void;
  onApply: (doc: CircuitDoc, label: string) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<'schema' | 'balance' | null>(null);
  const [result, setResult] = useState<SchemaResult | null>(null);
  const [balance, setBalance] = useState<BalanceResult | null>(null);
  const [prompt, setPrompt] = useState('');
  const [shape, setShape] = useState<'thevenin' | 'norton' | 'auto'>('auto');
  const [error, setError] = useState<string | null>(null);

  /* clé personnelle : saisie ponctuelle, envoyée une seule fois */
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyValue, setKeyValue] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyMessage, setKeyMessage] = useState<string | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);

  const inline = variant === 'panel';
  const cols = columns ?? (inline ? 1 : 2);
  const ready = Boolean(status?.ready);
  const model = status?.model ?? 'gemini-2.5-flash';

  async function post<T>(url: string, body: unknown): Promise<T> {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      /* la porte a pu se refermer entre-temps : on resynchronise l'état */
      if (payload?.code === 'AI_OFF') onRefresh();
      throw new Error(payload?.error ?? 'Requête refusée par le serveur.');
    }
    return payload as T;
  }

  async function askSchema() {
    setBusy('schema');
    setError(null);
    setResult(null);
    try {
      setResult(await post<SchemaResult>('/api/ai/schema', { doc, question: prompt || undefined, shape }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function askBalance() {
    setBusy('balance');
    setError(null);
    setBalance(null);
    try {
      setBalance(await post<BalanceResult>('/api/ai/balance', { doc }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function activate() {
    setConsentBusy(true);
    setError(null);
    try {
      await post('/api/ai/consent', { enabled: true });
      onRefresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setConsentBusy(false);
    }
  }

  async function saveKey() {
    setKeyBusy(true);
    setKeyMessage(null);
    setError(null);
    try {
      await post('/api/profile/keys', { provider: 'gemini', key: keyValue.trim() });
      /* enregistrer sa clé depuis l'assistant vaut consentement explicite */
      await post('/api/ai/consent', { enabled: true }).catch(() => undefined);
      setKeyValue('');
      setKeyOpen(false);
      setKeyMessage('Clé chiffrée et assistant activé.');
      onRefresh();
    } catch (e) {
      setKeyMessage((e as Error).message);
    } finally {
      setKeyBusy(false);
    }
  }

  const body = (
    <>
      {/* ------------------------------------------------------------ portes */}
      {!status ? (
        <p className="flex items-center gap-2 text-[11px] text-fg-mute">
          <Loader2 size={12} className="animate-spin" /> Vérification de l’assistant…
        </p>
      ) : null}

      {status?.switchedOff ? (
        <div className="rounded-xl border border-spark-coral/40 bg-spark-coral/[0.07] p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-spark-coral">
            <AlertTriangle size={13} /> Assistant coupé par l’administrateur
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-soft">{status.reason}</p>
          <p className="mt-2 text-[10.5px] text-fg-mute">
            Le rééquilibrage ci-dessous reste utilisable : il fonctionne avec le moteur local, sans modèle de langage.
          </p>
        </div>
      ) : null}

      {status && !status.switchedOff && status.signedIn === false ? (
        <div className="rounded-xl border border-spark-cyan/40 bg-spark-cyan/[0.07] p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-spark-cyan">
            <KeyRound size={13} /> Connectez-vous pour activer l’assistant
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-soft">
            Le consentement et la clé (chiffrée) sont rangés dans votre compte : c’est ce qui permet de retrouver
            l’assistant d’un appareil à l’autre. Le studio et le rééquilibrage fonctionnent sans compte.
          </p>
          <a href="/compte?mode=connexion" className="btn btn-primary btn-sm mt-2">
            Se connecter <ArrowRight size={11} />
          </a>
        </div>
      ) : null}

      {status && !status.switchedOff && status.signedIn !== false && !status.configured ? (
        <div className="rounded-xl border border-spark-amber/40 bg-spark-amber/[0.07] p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-spark-amber">
            <KeyRound size={13} /> Ajoutez votre clé : c’est tout ce qui manque
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-soft">
            L’assistant a besoin d’une clé Gemini (ou OpenAI). Collez la vôtre ici : elle est chiffrée (AES-256-GCM)
            dans votre compte, jamais renvoyée au navigateur, et sert uniquement aux appels serveur→Google.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setKeyOpen((v) => !v)}
              className="btn btn-primary btn-sm"
              aria-expanded={keyOpen}
            >
              <KeyRound size={12} /> {keyOpen ? 'Masquer le champ' : 'Coller ma clé Gemini'}
            </button>
            <a href="/compte?onglet=cles" className="btn btn-sm border-line/60">
              Gérer mes clés <ArrowRight size={11} />
            </a>
          </div>
          {keyOpen ? (
            <div className="mt-2 flex flex-col gap-1.5">
              <input
                type="password"
                value={keyValue}
                onChange={(e) => setKeyValue(e.target.value)}
                placeholder="AIza… (clé API Gemini)"
                autoComplete="off"
                spellCheck={false}
                className="field font-mono text-[11px]"
                aria-label="Clé API Gemini"
              />
              <button
                type="button"
                onClick={saveKey}
                disabled={keyValue.trim().length < 10 || keyBusy}
                className="btn btn-sm border-spark-cyan/40 text-spark-cyan"
              >
                {keyBusy ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={12} />}
                Enregistrer et activer
              </button>
            </div>
          ) : null}
          {keyMessage ? <p className="mt-2 text-[10.5px] leading-relaxed text-fg-soft">{keyMessage}</p> : null}
        </div>
      ) : null}

      {status && !status.switchedOff && status.signedIn !== false && status.configured && !status.consented ? (
        <div className="rounded-xl border border-spark-violet/40 bg-spark-violet/[0.07] p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-spark-violet">
            <Sparkles size={13} /> Un clic pour activer
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-fg-soft">
            La clé est prête ({SOURCE_LABEL[status.keySource]}). L’assistant reste désactivé par défaut : activez-le
            pour ce compte, vous pourrez le couper à tout moment.
          </p>
          <button type="button" onClick={activate} disabled={consentBusy} className="btn btn-primary btn-sm mt-2">
            {consentBusy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
            Activer l’assistant
          </button>
        </div>
      ) : null}

      {ready ? (
        <p className="flex items-center gap-1.5 text-[10.5px] text-spark-green">
          <ShieldCheck size={11} /> Prêt · {SOURCE_LABEL[status!.keySource]} ·{' '}
          <span className="font-mono text-fg-soft">{model}</span>
        </p>
      ) : null}

      {/* -------------------------------------------------------- deux actions */}
      <div className={cn('mt-3 grid gap-2', cols === 2 ? 'sm:grid-cols-2' : 'grid-cols-1')}>
        <div className={cn('rounded-xl border border-line/50 bg-ink-850/50 p-3', !ready && 'opacity-70')}>
          <p className="flex items-center gap-1.5 text-[12px] font-medium">
            <Wand2 size={13} className="text-spark-violet" /> Schéma équivalent
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-fg-mute">
            Le modèle propose un montage Thévenin ou Norton ; le solveur le recalcule et mesure l’écart.
          </p>
          <div className="mt-2 flex gap-1">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'thevenin', label: 'Thévenin' },
                { id: 'norton', label: 'Norton' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setShape(item.id)}
                className={cn(
                  'rounded-md border px-2 py-1 text-[10px] transition',
                  shape === item.id
                    ? 'border-spark-cyan/60 bg-spark-cyan/10 text-spark-cyan'
                    : 'border-line/50 text-fg-mute hover:text-fg-soft',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Précision (facultatif)…"
            className="field mt-2 text-[11px]"
            maxLength={300}
          />
          <button
            type="button"
            onClick={askSchema}
            disabled={!ready || busy !== null}
            className="btn btn-primary btn-sm mt-2 w-full"
            title={ready ? undefined : 'Activez l’assistant pour générer un schéma'}
          >
            {busy === 'schema' ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Générer avec Gemini
          </button>
        </div>

        <div className="rounded-xl border border-line/50 bg-ink-850/50 p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-medium">
            <RotateCcw size={13} className="text-spark-green" /> Rééquilibrer
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-fg-mute">
            Contrôle physique déterministe : bornes, masse, valeurs nulles, sources court-circuitées ou ouvertes.
          </p>
          <div className="mt-2 rounded-md border border-line/40 bg-ink-950/40 p-2">
            <p className="text-[9.5px] leading-relaxed text-fg-mute">
              10 contrôles, aucune valeur inventée : seules les incohérences sont corrigées. Fonctionne sans clé.
            </p>
          </div>
          <button
            type="button"
            onClick={askBalance}
            disabled={busy !== null}
            className="btn btn-sm mt-2 w-full border-spark-green/40 text-spark-green"
          >
            {busy === 'balance' ? <Loader2 size={12} className="animate-spin" /> : <Cpu size={12} />}
            Analyser et rééquilibrer
          </button>
        </div>
      </div>

      {error ? (
        <div className="mt-3 rounded-lg border border-spark-coral/40 bg-spark-coral/[0.08] p-2.5">
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-spark-coral">
            <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {error}
          </p>
        </div>
      ) : null}

      {/* ------------------------------------------------ résultat schéma */}
      {result ? (
        <div className="mt-3 rounded-xl border border-line/60 bg-ink-850/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold">
              {result.ok ? 'Schéma équivalent certifié' : 'Proposition à vérifier'}
            </p>
            <span
              className={cn(
                'chip',
                result.ok
                  ? 'border-spark-green/40 bg-spark-green/10 text-spark-green'
                  : 'border-spark-amber/40 bg-spark-amber/10 text-spark-amber',
              )}
            >
              {result.ok ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
              {result.check ? `écart ${result.check.deviationPct} %` : result.model}
            </span>
          </div>

          {result.check ? (
            <dl className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              <div className="rounded border border-line/40 bg-ink-950/50 px-2 py-1">
                <dt className="text-fg-mute">U_th attendu</dt>
                <dd className="text-spark-cyan">{formatSI(result.check.vthExpected, 'V', { digits: 4 })}</dd>
              </div>
              <div className="rounded border border-line/40 bg-ink-950/50 px-2 py-1">
                <dt className="text-fg-mute">U_th proposé</dt>
                <dd className="text-spark-cyan">{formatSI(result.check.vthProposed, 'V', { digits: 4 })}</dd>
              </div>
            </dl>
          ) : null}

          {result.explanation ? <p className="mt-2 text-[11px] leading-relaxed text-fg-soft">{result.explanation}</p> : null}
          {result.warning ? <p className="mt-2 text-[10.5px] leading-relaxed text-spark-amber">{result.warning}</p> : null}
          {result.error ? <p className="mt-2 text-[10.5px] leading-relaxed text-spark-coral">{result.error}</p> : null}

          {result.doc ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {result.doc.components.map((c) => (
                <span key={c.id} className="chip font-mono">
                  {c.id} · {c.kind} · {formatSI(c.value, '')}
                </span>
              ))}
              <button
                type="button"
                onClick={() => {
                  onApply(result.doc!, 'Schéma équivalent Gemini');
                  onClose();
                }}
                className="btn btn-sm ml-auto border-spark-cyan/40 text-spark-cyan"
              >
                Remplacer le montage <ArrowRight size={12} />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ---------------------------------------------- résultat balance */}
      {balance ? (
        <div className="mt-3 rounded-xl border border-line/60 bg-ink-850/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold">Rapport de rééquilibrage</p>
            <span
              className={cn(
                'chip',
                balance.status.ok
                  ? 'border-spark-green/40 bg-spark-green/10 text-spark-green'
                  : 'border-spark-coral/40 bg-spark-coral/10 text-spark-coral',
              )}
            >
              {balance.status.ok ? 'calculable' : 'incomplet'}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px]">
            {[
              { label: 'U_th', value: balance.status.vth, unit: 'V' },
              { label: 'Z_th', value: balance.status.rth, unit: 'Ω' },
              { label: 'I_N', value: balance.status.inorton, unit: 'A' },
            ].map((item) => (
              <div key={item.label} className="rounded border border-line/40 bg-ink-950/50 px-2 py-1">
                <p className="text-fg-mute">{item.label}</p>
                <p className="text-fg">
                  {Number.isFinite(item.value) ? formatSI(item.value, item.unit, { digits: 3 }) : '∞'}
                </p>
              </div>
            ))}
          </div>

          {balance.fixes.length ? (
            <ul className="mt-2 space-y-1">
              {balance.fixes.map((fix, index) => (
                <li key={`${fix.code}-${index}`} className="flex items-start gap-1.5 text-[10.5px] leading-relaxed">
                  <span
                    className={cn(
                      'mt-0.5 shrink-0 rounded px-1 text-[8.5px] font-semibold uppercase',
                      fix.severity === 'correction'
                        ? 'bg-spark-cyan/15 text-spark-cyan'
                        : 'bg-spark-amber/15 text-spark-amber',
                    )}
                  >
                    {fix.severity === 'correction' ? 'corrigé' : 'conseil'}
                  </span>
                  <span className="text-fg-soft">{fix.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-spark-green">
              <CheckCircle2 size={12} /> Aucune incohérence détectée : le montage est déjà équilibré.
            </p>
          )}

          {balance.changed ? (
            <button
              type="button"
              onClick={() => {
                onApply(balance.doc, 'Montage rééquilibré');
                onClose();
              }}
              className="btn btn-sm mt-2 w-full border-spark-green/40 text-spark-green"
            >
              Appliquer les corrections <ArrowRight size={12} />
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );

  if (inline) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-2 border-b border-line/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold">
              <Sparkles size={13} className="text-spark-violet" /> Assistant IA
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-fg-mute">
              <span className="font-mono text-fg-soft">{model}</span>
              <span>·</span>
              <span>{SOURCE_LABEL[status?.keySource ?? 'aucune']}</span>
              <a href="/compte?onglet=cles" className="underline decoration-dotted hover:text-fg-soft">
                gérer
              </a>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-fg-mute hover:text-fg" aria-label="Fermer l’assistant">
            <X size={14} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {body}
          <p className="mt-3 border-t border-line/50 pt-2 text-[9.5px] leading-relaxed text-fg-mute">
            La clé n’est jamais exposée au navigateur : seules les requêtes serveur→Google l’utilisent. Toute
            proposition est recalculée localement avant d’être acceptable.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center">
      <button type="button" aria-label="Fermer" className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-spark-cyan/30 bg-ink-900 shadow-panel">
        <div className="flex items-start justify-between gap-3 border-b border-line/60 bg-gradient-to-r from-spark-cyan/[0.08] to-spark-violet/[0.08] px-4 py-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl border border-spark-cyan/40 bg-spark-cyan/10 text-spark-cyan">
              <Sparkles size={16} />
            </span>
            <div>
              <p className="text-[14px] font-semibold">Assistant IA du studio</p>
              <p className="text-[11px] text-fg-mute">
                Modèle <span className="font-mono text-fg-soft">{model}</span> ·{' '}
                {SOURCE_LABEL[status?.keySource ?? 'aucune']} ·{' '}
                <a href="/compte?onglet=cles" className="underline decoration-dotted hover:text-fg-soft">
                  gérer mes clés
                </a>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-fg-mute hover:text-fg" aria-label="Fermer">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{body}</div>

        <div className="border-t border-line/60 bg-ink-950/40 px-4 py-2">
          <p className="text-[9.5px] leading-relaxed text-fg-mute">
            La clé n’est jamais exposée au navigateur : seules les requêtes serveur→Google l’utilisent. Toute
            proposition est recalculée localement avant d’être acceptable.
          </p>
        </div>
      </div>
    </div>
  );
}
