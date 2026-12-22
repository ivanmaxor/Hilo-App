import { describe, expect, it } from 'vitest';
import { handoffContinue, handoffFor, handoffRequest, handoffWithoutNotes, HANDOFF_FILE, otherAgent } from '../../src/shared/handoff';

describe('relevo entre agentes', () => {
  it('el destino es un dato', () => {
    expect(otherAgent('claude')).toBe('codex');
    expect(handoffRequest('codex')).toContain('Codex');
    expect(handoffWithoutNotes('claude')).toContain('Claude');
  });

  // En varias líneas, el pegado en Claude espera a que atienda; y ninguno puede llevar controles.
  it('son textos de varias líneas, sin Enter al final', () => {
    for (const text of [handoffRequest('claude'), handoffContinue(), handoffWithoutNotes('codex')]) {
      expect(text).toContain('\n');
      expect(text.endsWith('\n')).toBe(false);
      // eslint-disable-next-line no-control-regex
      expect(text).not.toMatch(/[\x00-\x09\x0b-\x1f\x7f]/);
    }
    expect(handoffRequest('codex')).toContain(HANDOFF_FILE);
    expect(handoffContinue()).toContain(HANDOFF_FILE);
  });

  // Un salto de línea en Codex puede enviar el mensaje solo.
  it('a Codex le llega en una sola línea; a Claude, como está', () => {
    for (const text of [handoffRequest('claude'), handoffContinue(), handoffWithoutNotes('claude')]) {
      expect(handoffFor('codex', text)).not.toMatch(/[\r\n]/);
      expect(handoffFor('claude', text)).toBe(text);
    }
  });
});
