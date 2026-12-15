import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeEditor } from '../test/fakeEditor';
import { Inspector } from './Inspector';

function renderFor(nodeId: string | null, overrides = {}) {
  const base = fakeEditor();
  const editor = fakeEditor({ selected: base.nodes.find((node) => node.id === nodeId) ?? null, ...overrides });
  render(<Inspector editor={editor} issuesByNode={new Map()} onExport={vi.fn()} onDelete={vi.fn()} />);
  return editor;
}

describe('Inspector', () => {
  it('shows workflow settings when nothing is selected', async () => {
    const onDelete = vi.fn();
    const editor = fakeEditor();
    render(<Inspector editor={editor} issuesByNode={new Map()} onExport={vi.fn()} onDelete={onDelete} />);

    expect(screen.getByRole('heading', { name: 'Workflow settings' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete workflow' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('edits a condition', async () => {
    const editor = renderFor('check');

    expect(screen.getByLabelText('Field')).toHaveValue('order.total');
    await userEvent.selectOptions(screen.getByLabelText('Comparison'), 'is at most');

    expect(editor.updateStep).toHaveBeenLastCalledWith('check', {
      config: { field: 'order.total', operator: 'LESS_OR_EQUAL', value: '1000' },
    });
  });

  it('hides the value for emptiness checks', () => {
    const base = fakeEditor();
    const check = base.nodes.find((node) => node.id === 'check')!;
    renderFor('check', { selected: { ...check, data: { ...check.data, config: { field: 'note', operator: 'IS_EMPTY' } } } });

    expect(screen.queryByLabelText('Value')).not.toBeInTheDocument();
  });

  it('suggests fields from the test input and inserts them into log messages', async () => {
    const editor = renderFor('warn');

    await userEvent.click(screen.getByRole('button', { name: 'order.total' }));

    expect(editor.updateStep).toHaveBeenCalledWith('warn', {
      config: { level: 'WARN', message: 'Order {{order.id}} needs approval{{order.total}}' },
    });
  });

  it('changes the log level', async () => {
    const editor = renderFor('warn');

    await userEvent.click(screen.getByRole('radio', { name: 'Error' }));

    expect(editor.updateStep).toHaveBeenCalledWith('warn', { config: { level: 'ERROR', message: 'Order {{order.id}} needs approval' } });
  });

  it('only saves test input that is a JSON object', () => {
    const editor = renderFor('start');
    const input = screen.getByLabelText('Test input');

    fireEvent.change(input, { target: { value: '{"order": ' } });
    expect(screen.getByText(/isn't valid JSON yet/)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(input, { target: { value: '[1]' } });
    expect(screen.getByText(/must be a JSON object/)).toBeInTheDocument();
    expect(editor.updateStep).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '{"order": {"total": 5}}' } });
    expect(editor.updateStep).toHaveBeenCalledWith('start', { config: { input: { order: { total: 5 } } } });
  });

  it('shows problems for the selected step and removes it', async () => {
    const base = fakeEditor();
    const editor = fakeEditor({ selected: base.nodes.find((node) => node.id === 'warn')! });
    render(
      <Inspector
        editor={editor}
        issuesByNode={new Map([['warn', [{ severity: 'ERROR', code: 'LOG_MESSAGE_MISSING', message: '"Ask finance" needs a message to write.', nodeId: 'warn' }]]])}
        onExport={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole('list', { name: 'Problems with this step' })).toHaveTextContent('needs a message');
    await userEvent.click(screen.getByRole('button', { name: 'Remove step' }));
    expect(editor.removeStep).toHaveBeenCalledWith('warn');
  });
});
