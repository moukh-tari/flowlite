import { describe, expect, it } from 'vitest';
import { orderDefinition } from '../test/fixtures';
import { exportFileName, exportWorkflow, parseWorkflowFile } from './fileFormat';

describe('workflow files', () => {
  it('reads back what it exports', () => {
    const draft = { name: 'Order routing', description: 'Routes orders', definition: orderDefinition };

    const parsed = parseWorkflowFile(exportWorkflow(draft));

    expect(parsed).toEqual({ ok: true, draft });
  });

  it('names files after the workflow', () => {
    expect(exportFileName('Order approval: EU / UK')).toBe('order-approval-eu-uk.flowlite.json');
    expect(exportFileName('***')).toBe('workflow.flowlite.json');
  });

  it('fills in missing names, labels, positions and edge ids', () => {
    const parsed = parseWorkflowFile(
      JSON.stringify({
        definition: {
          nodes: [{ id: 's', type: 'START' }],
          edges: [{ source: 's', target: 'e' }],
        },
      }),
    );

    expect(parsed.ok && parsed.draft).toEqual({
      name: 'Imported workflow',
      description: '',
      definition: {
        nodes: [{ id: 's', type: 'START', label: '', position: { x: 0, y: 0 }, config: {} }],
        edges: [{ id: 'e-1', source: 's', target: 'e', sourceHandle: '' }],
      },
    });
  });

  it.each([
    ['not json', "That file isn't valid JSON."],
    ['[1, 2]', 'That file has no workflow definition. Export one from FlowLite to see the format.'],
    ['{"definition": {"nodes": {}}}', 'The definition needs "nodes" and "edges" lists.'],
    ['{"definition": {"nodes": [{"type": "START"}], "edges": []}}', 'Step 1 has no id.'],
    ['{"definition": {"nodes": [{"id": "x", "type": "EMAIL"}], "edges": []}}', 'Step "x" has an unknown type: EMAIL.'],
    ['{"definition": {"nodes": [], "edges": [{"source": "a"}]}}', 'Connection 1 needs a source and a target.'],
  ])('explains what is wrong with %s', (text, error) => {
    expect(parseWorkflowFile(text)).toEqual({ ok: false, error });
  });

  it('refuses very large files', () => {
    expect(parseWorkflowFile(' '.repeat(600 * 1024)).ok).toBe(false);
  });
});
