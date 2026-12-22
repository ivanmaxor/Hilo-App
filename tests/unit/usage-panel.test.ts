import { describe, expect, it } from 'vitest';
import { usagePanel } from '../../src/shared/usagePanel';
import { reduce } from '../../src/shared/reducer';
import { defaultState } from '../../src/shared/defaults';
import { isValidAction } from '../../src/shared/validate';

describe('medidores anclados o en una línea', () => {
  it('un estado anterior, o roto, queda con nada anclado', () => {
    const vacio = { pinned: { claude: false, codex: false }, mini: { claude: false, codex: false } };
    expect(usagePanel(undefined)).toEqual(vacio);
    expect(usagePanel({ pinned: { claude: 'sí' }, pos: { x: NaN, y: 1 } })).toEqual(vacio);
  });

  it('anclar uno no toca al otro, y la posición se conserva', () => {
    let state = defaultState();
    state = reduce(state, { type: 'ui/usage', model: 'codex', pinned: true });
    state = reduce(state, { type: 'ui/usagePos', x: 10, y: 20 });
    state = reduce(state, { type: 'ui/usage', model: 'claude', mini: true });
    expect(state.ui.usagePanel).toEqual({ pinned: { claude: false, codex: true }, mini: { claude: true, codex: false }, pos: { x: 10, y: 20 } });
  });

  it('el renderer no puede mandar modelos inventados ni mover la ventanita', () => {
    expect(isValidAction({ type: 'ui/usage', model: 'codex', mini: true })).toBe(true);
    expect(isValidAction({ type: 'ui/usage', model: 'otro' as never, mini: true })).toBe(false);
    expect(isValidAction({ type: 'ui/usagePos', x: 1, y: 2 })).toBe(false);
  });
});
