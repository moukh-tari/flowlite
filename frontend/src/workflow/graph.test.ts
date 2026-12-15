import { describe, expect, it } from 'vitest';
import { orderDefinition } from '../test/fixtures';
import { blankDraft, checkConnection, connect, createStep, draftSignature, findFreePosition, logicSignature, toDefinition, toFlow } from './graph';

describe('toFlow and toDefinition', () => {
  it('round-trips a definition', () => {
    const { nodes, edges } = toFlow(orderDefinition);

    expect(toDefinition(nodes, edges)).toEqual(orderDefinition);
  });

  it('uses the track edge type and null handles for single exits', () => {
    const { edges } = toFlow(orderDefinition);

    expect(edges[0]).toMatchObject({ type: 'track', sourceHandle: null });
    expect(edges[1]).toMatchObject({ sourceHandle: 'true' });
  });

  it('rounds positions and trims labels when saving', () => {
    const { nodes, edges } = toFlow(orderDefinition);
    nodes[0] = { ...nodes[0]!, position: { x: 10.6, y: 99.2 }, data: { ...nodes[0]!.data, label: '  New order ' } };

    const saved = toDefinition(nodes, edges).nodes[0]!;

    expect(saved.position).toEqual({ x: 11, y: 99 });
    expect(saved.label).toBe('New order');
  });
});

describe('signatures', () => {
  it('ignore selection and measurement state', () => {
    const { nodes, edges } = toFlow(orderDefinition);
    const before = draftSignature({ name: 'A', definition: toDefinition(nodes, edges) });
    const touched = nodes.map((node) => ({ ...node, selected: true, measured: { width: 224, height: 64 } }));

    expect(draftSignature({ name: 'A', definition: toDefinition(touched, edges) })).toBe(before);
  });

  it('treat moving a step as a change to save but not a change in logic', () => {
    const { nodes, edges } = toFlow(orderDefinition);
    const moved = nodes.map((node) => (node.id === 'warn' ? { ...node, position: { x: 650, y: 40 } } : node));
    const original = toDefinition(nodes, edges);
    const after = toDefinition(moved, edges);

    expect(draftSignature({ name: 'A', definition: after })).not.toBe(draftSignature({ name: 'A', definition: original }));
    expect(logicSignature(after)).toBe(logicSignature(original));
  });

  it('ignore surrounding whitespace in name and description', () => {
    expect(draftSignature({ name: ' A ', description: 'x ', definition: orderDefinition })).toBe(
      draftSignature({ name: 'A', description: 'x', definition: orderDefinition }),
    );
  });
});

describe('createStep', () => {
  it('gives each new step a readable id that is not taken', () => {
    const { nodes } = toFlow(orderDefinition);
    const first = createStep('CONDITION', { x: 0, y: 0 }, nodes);
    const second = createStep('CONDITION', { x: 0, y: 0 }, [...nodes, first]);

    expect(first.id).toBe('condition-2');
    expect(second.id).toBe('condition-3');
    expect(first.data).toEqual({ label: 'Check a field', config: { field: '', operator: 'EQUALS', value: '' } });
    expect(first.selected).toBe(true);
  });

  it('skips ids already used by imported steps', () => {
    const existing = [{ ...createStep('LOG', { x: 0, y: 0 }, []), id: 'log-1' }, { ...createStep('LOG', { x: 0, y: 0 }, []), id: 'log-3' }];

    expect(createStep('LOG', { x: 0, y: 0 }, existing).id).toBe('log-4');
  });
});

describe('connections', () => {
  const { nodes, edges } = toFlow(orderDefinition);

  it('replaces the old connection when an exit is reconnected', () => {
    const next = connect(edges, { source: 'check', target: 'review', sourceHandle: 'true', targetHandle: null });

    const yes = next.filter((edge) => edge.source === 'check' && edge.sourceHandle === 'true');
    expect(yes).toHaveLength(1);
    expect(yes[0]).toMatchObject({ target: 'review', id: 'e-check-review-true' });
    expect(next.find((edge) => edge.id === 'e4')).toBeDefined();
  });

  it('keeps edge ids unique', () => {
    const once = connect(edges, { source: 'warn', target: 'approved', sourceHandle: null, targetHandle: null });
    const twice = connect([...once, { ...once.at(-1)!, source: 'other' }], {
      source: 'warn',
      target: 'approved',
      sourceHandle: null,
      targetHandle: null,
    });

    expect(new Set(twice.map((edge) => edge.id)).size).toBe(twice.length);
  });

  it.each([
    ['check', 'check', "A step can't connect to itself."],
    ['check', 'start', 'Nothing can lead into the Start step.'],
    ['review', 'approved', "End steps can't lead anywhere."],
    ['check', 'ghost', 'Both ends must be steps.'],
  ])('rejects %s -> %s', (source, target, reason) => {
    expect(checkConnection({ source, target, sourceHandle: null, targetHandle: null }, nodes)).toEqual({ ok: false, reason });
  });

  it('allows a normal connection', () => {
    expect(checkConnection({ source: 'warn', target: 'approved', sourceHandle: null, targetHandle: null }, nodes)).toEqual({ ok: true });
  });
});

it('starts new workflows with Start connected to End', () => {
  const draft = blankDraft();
  expect(draft.definition.nodes.map((node) => node.type)).toEqual(['START', 'END']);
  expect(draft.definition.edges).toHaveLength(1);
});

describe('findFreePosition', () => {
  const { nodes } = toFlow(orderDefinition);

  it('keeps the spot when it is free', () => {
    expect(findFreePosition({ x: 300, y: 400 }, nodes)).toEqual({ x: 300, y: 400 });
  });

  it('moves to the nearest spot that clears existing steps', () => {
    // "check" sits at (300, 100), so a step there has to move straight up or down.
    const spot = findFreePosition({ x: 310, y: 110 }, nodes);

    expect(spot.x).toBe(310);
    expect(Math.abs(spot.y - 110)).toBe(64 + 24);
  });

  it('never stacks repeated additions', () => {
    const placed = [...nodes];
    for (let i = 0; i < 6; i += 1) {
      placed.push(createStep('LOG', findFreePosition({ x: 310, y: 110 }, placed), placed));
    }
    const spots = placed.slice(nodes.length).map((node) => `${node.position.x},${node.position.y}`);

    expect(new Set(spots).size).toBe(6);
  });
});
