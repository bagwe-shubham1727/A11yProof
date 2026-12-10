/**
 * Prompt building. Page text is data, never instructions.
 *
 *  - The system message is fixed text. It never contains page-derived text.
 *  - Page- and repo-derived text appears only inside a fenced data block in the user message.
 *  - Fence format (the open and close markers each appear exactly once per block):
 *      <<<A11YPROOF_DATA id="{fence}" origin="{origin}">>>
 *      ...sanitised text...
 *      <<<END_A11YPROOF_DATA id="{fence}">>>
 *  - Sanitising: strip control characters (except \n and \t), bidi overrides and zero-width characters;
 *    neutralise any "<<<" or ">>>" in the text (so the text cannot forge a marker, whatever the fence is);
 *    truncate to UNTRUSTED_MAX_CHARS and say how much was cut.
 */

import { notImplemented } from './not-implemented';
import type { ActInput, DecideInput, IdSource, UntrustedText } from './types';

export const UNTRUSTED_MAX_CHARS = 2000;

export interface ModelPrompt {
  readonly system: string;
  readonly user: string;
}

export function sanitizeUntrusted(_t: UntrustedText): UntrustedText {
  return notImplemented('sanitizeUntrusted');
}

export function renderDataBlock(_items: readonly UntrustedText[], _fence: string): string {
  return notImplemented('renderDataBlock');
}

export function buildDecidePrompt(_input: DecideInput, _ids: IdSource): ModelPrompt {
  return notImplemented('buildDecidePrompt');
}

export function buildActPrompt(
  _input: Omit<ActInput, 'readFile'>,
  _sourceFiles: readonly UntrustedText[],
  _ids: IdSource,
): ModelPrompt {
  return notImplemented('buildActPrompt');
}
