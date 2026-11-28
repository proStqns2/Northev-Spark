/**
 * Porte d'entrée de l'assistant IA — séparée du compte et du studio.
 *
 * Principe : **créer un compte, se connecter, dessiner un montage et calculer
 * ne dépendent jamais de l'IA**. L'assistant est une zone à part, avec :
 *
 *  1. un interrupteur serveur (`AI_ASSISTANT_ENABLED`) ;
 *  2. un consentement explicite et révocable par utilisateur (`prefs.ai`) ;
 *  3. une clé utilisable : celle du serveur *ou* celle du compte (coffre
 *     chiffré). C'est ce dernier point qui manquait : une clé personnelle
 *     enregistrée dans le compte n'ouvrait pas la porte, et l'assistant
 *     répondait « désactivé sur ce serveur » alors que la clé existait.
 *
 * Sans clé fournisseur, l'application reste complète : le solveur, l'académie,
 * le laboratoire et les exercices sont entièrement locaux.
 */

import { findUserById } from '@/lib/db/repo';
import type { StoredUser } from '@/lib/db/store';
import { geminiStatus } from './gemini';

/** fournisseurs disposant d'une clé personnelle (coffre du compte) */
export interface PersonalFlags {
  gemini?: boolean;
  openai?: boolean;
  openrouter?: boolean;
}

export interface AiStatus {
  /** l'assistant est-il authorisé côté serveur ? */
  enabled: boolean;
  /** au moins un fournisseur a-t-il une clé utilisable (serveur ou compte) ? */
  configured: boolean;
  /** l'utilisateur a-t-il donné son accord ? */
  consented: boolean;
  /** un compte est-il connecté ? (le consentement et les clés vivent dessus) */
  signedIn: boolean;
  /** le client peut-il envoyer une requête maintenant ? */
  ready: boolean;
  providers: { openai: boolean; gemini: boolean; openrouter: boolean };
  /** d'où vient la clé qui fait fonctionner l'assistant */
  keySource: 'compte' | 'serveur' | 'aucune';
  /** l'interrupteur serveur a-t-il été coupé explicitement ? */
  switchedOff: boolean;
  model?: string;
  reason?: string;
}

const OFF_MESSAGE =
  'L’assistant IA a été coupé par l’administrateur de ce serveur (AI_ASSISTANT_ENABLED=off). Le studio, l’académie et le laboratoire fonctionnent sans lui.';

/** l'interrupteur serveur a-t-il été coupé explicitement ? */
function switchedOffByAdmin(): boolean {
  const flag = (process.env.AI_ASSISTANT_ENABLED ?? '').toLowerCase();
  return flag === 'off' || flag === '0' || flag === 'false';
}

function switchedOnByAdmin(): boolean {
  const flag = (process.env.AI_ASSISTANT_ENABLED ?? '').toLowerCase();
  return flag === 'on' || flag === '1' || flag === 'true';
}

function serverFlags() {
  return {
    openai: Boolean(process.env.OPENAI_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
  };
}

function mergedFlags(personal: PersonalFlags) {
  const server = serverFlags();
  return {
    openai: server.openai || Boolean(personal.openai),
    gemini: server.gemini || Boolean(personal.gemini),
    openrouter: server.openrouter || Boolean(personal.openrouter),
  };
}

/**
 * L'assistant est-il autorisé par le serveur ?
 *
 * Seul l'interrupteur explicite (`AI_ASSISTANT_ENABLED`) coupe la porte. La
 * présence d'une clé n'est plus une condition d'autorisation : c'est
 * `configured` qui le dit. Cette séparation est ce qui permet à une clé
 * personnelle d'allumer l'assistant sur un serveur sans variable d'IA.
 */
export function aiServerEnabled(_personal: PersonalFlags = {}): boolean {
  return !switchedOffByAdmin();
}

/** clés présentes dans le coffre du compte (aucun déchiffrement nécessaire) */
export function personalFlagsOf(user: StoredUser | null | undefined): PersonalFlags {
  if (!user?.keys) return {};
  return {
    gemini: Boolean(user.keys.gemini?.sealed),
    openai: Boolean(user.keys.openai?.sealed),
  };
}

/** fournisseurs utilisables pour un compte : clés du serveur + clés du coffre */
export function providersFor(personal: PersonalFlags = {}) {
  return mergedFlags(personal);
}

export function aiStatusForUser(user: StoredUser | null, personal: PersonalFlags = {}): AiStatus {
  const server = serverFlags();
  const flags = mergedFlags(personal);
  const configured = Boolean(flags.openai || flags.gemini || flags.openrouter);
  const switchedOff = switchedOffByAdmin();
  const enabled = !switchedOff;
  const consented = Boolean(user?.prefs?.ai);
  const gemini = geminiStatus();
  const model = 'model' in gemini ? gemini.model : process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const keySource: AiStatus['keySource'] =
    personal.gemini || personal.openai
      ? 'compte'
      : server.openai || server.gemini || server.openrouter
        ? 'serveur'
        : 'aucune';
  const base: AiStatus = {
    enabled,
    configured,
    consented,
    signedIn: Boolean(user),
    ready: enabled && configured && consented,
    providers: flags,
    keySource,
    switchedOff,
    model,
  };
  if (switchedOff) return { ...base, reason: OFF_MESSAGE };
  if (!configured) {
    return {
      ...base,
      reason:
        'Aucune clé de fournisseur n’est disponible : ajoutez la vôtre (Gemini ou OpenAI), elle sera chiffrée dans votre compte.',
    };
  }
  if (!user) {
    return {
      ...base,
      reason:
        'Connectez-vous pour activer l’assistant : le consentement et les clés sont rangés dans votre compte.',
    };
  }
  if (!consented) {
    return {
      ...base,
      reason:
        'Vous n’avez pas encore activé l’assistant. Il est désactivé par défaut : activez-le d’un clic, quand vous le souhaitez.',
    };
  }
  return base;
}

export async function aiStatusForId(userId: string | null): Promise<AiStatus> {
  if (!userId) return aiStatusForUser(null);
  const user = (await findUserById(userId)) ?? null;
  return aiStatusForUser(user, personalFlagsOf(user));
}

export interface AiGateResult {
  ok: boolean;
  status: AiStatus;
}

/**
 * Vérifie qu'un appel IA est autorisé. Le refus est explicite (code + lien),
 * pour que l'interface puisse proposer l'activation au lieu d'échouer.
 */
export async function gateAi(userId: string | null): Promise<AiGateResult> {
  const status = await aiStatusForId(userId);
  return { ok: status.ready, status };
}

/** Message prêt à afficher quand la porte est fermée. */
export function gateMessage(status: AiStatus): string {
  if (status.switchedOff) return OFF_MESSAGE;
  if (!status.configured) {
    return 'Assistant indisponible : aucune clé fournisseur. Ajoutez la vôtre depuis le panneau Assistant ou dans /compte (elle sera chiffrée).';
  }
  if (!status.consented) return 'Activez d’abord l’assistant (il est désactivé par défaut) : un clic dans le panneau Assistant suffit.';
  return 'Assistant indisponible.';
}
