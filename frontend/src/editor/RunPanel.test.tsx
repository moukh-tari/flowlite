import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { failedResult, runOf, succeededResult } from '../test/fixtures';
import { fakeEditor } from '../test/fakeEditor';
import { traceAt } from '../workflow/trace';
import { RunPanel } from './RunPanel';

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('RunPanel', () => {
  it('invites a first run', async () => {
    const onRun = vi.fn();
    wrap(<RunPanel editor={fakeEditor()} onRun={onRun} onFocusStep={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Run workflow' }));

    expect(onRun).toHaveBeenCalled();
  });

  it('lists the steps of a finished run and focuses one on click', async () => {
    const onFocusStep = vi.fn();
    const editor = fakeEditor({ run: runOf(succeededResult), runIsCurrent: true, trace: traceAt(succeededResult, 4) });
    wrap(<RunPanel editor={editor} onRun={vi.fn()} onFocusStep={onFocusStep} />);

    expect(screen.getByRole('status')).toHaveTextContent('Succeeded with outcome “Sent for approval”');
    const steps = within(screen.getByRole('tabpanel')).getAllByRole('listitem');
    expect(steps).toHaveLength(4);
    expect(steps[1]).toHaveTextContent('Yes: order.total is greater than 1000 (found 1200)');
    expect(screen.getByText('1 step not on this route.')).toBeInTheDocument();

    await userEvent.click(within(steps[2]!).getByRole('button'));
    expect(onFocusStep).toHaveBeenCalledWith('warn');
  });

  it('reveals steps as the trace animates', () => {
    const editor = fakeEditor({ run: runOf(succeededResult), runIsCurrent: true, trace: traceAt(succeededResult, 2) });
    wrap(<RunPanel editor={editor} onRun={vi.fn()} onFocusStep={vi.fn()} />);

    expect(within(screen.getByRole('tabpanel')).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows why a run failed', () => {
    const editor = fakeEditor({ run: runOf(failedResult), runIsCurrent: true, trace: traceAt(failedResult, 9) });
    wrap(<RunPanel editor={editor} onRun={vi.fn()} onFocusStep={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('Failed');
    expect(screen.getByText(/failed: Expected a number at "order.total"/)).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Failed' })).toHaveLength(2); // headline and the failed step
  });

  it('shows the log with levels and step names', async () => {
    const editor = fakeEditor({ run: runOf(succeededResult), runIsCurrent: true, trace: traceAt(succeededResult, 4) });
    wrap(<RunPanel editor={editor} onRun={vi.fn()} onFocusStep={vi.fn()} />);

    await userEvent.click(screen.getByRole('tab', { name: 'Log' }));

    const rows = within(screen.getByRole('table', { name: 'Run log' })).getAllByRole('row');
    expect(rows[2]).toHaveTextContent('WARN');
    expect(rows[2]).toHaveTextContent('Ask finance');
    expect(rows[2]).toHaveTextContent('Order SO-1 needs approval');
  });

  it('warns when the workflow changed after the run', () => {
    const editor = fakeEditor({ run: runOf(succeededResult), runIsCurrent: false, trace: null });
    wrap(<RunPanel editor={editor} onRun={vi.fn()} onFocusStep={vi.fn()} />);

    expect(screen.getByText(/You changed the workflow after this run/)).toBeInTheDocument();
  });

  it('asks to save before there is a history', async () => {
    wrap(<RunPanel editor={fakeEditor({ id: null, isNew: true })} onRun={vi.fn()} onFocusStep={vi.fn()} />);

    await userEvent.click(screen.getByRole('tab', { name: 'History' }));

    expect(screen.getByText('Save the workflow to keep a history of its runs.')).toBeInTheDocument();
  });
});
