import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ValidationIssue, ValidationReport } from '../api/types';
import { IssuesButton } from './IssuesButton';

const report: ValidationReport = {
  valid: false,
  errorCount: 2,
  warningCount: 1,
  issues: [
    { severity: 'ERROR', code: 'MISSING_END', message: 'Add an End step so every path has somewhere to finish.' },
    { severity: 'ERROR', code: 'EXIT_UNCONNECTED', message: 'The No exit of "Check" isn\'t connected.', nodeId: 'check' },
    { severity: 'WARNING', code: 'UNREACHABLE', message: '"Orphan" can\'t be reached from Start.', nodeId: 'orphan' },
  ],
};

function Harness({ value, onSelect }: { value?: ValidationReport; onSelect?: (issue: ValidationIssue) => void }) {
  const [open, setOpen] = useState(false);
  return <IssuesButton report={value} pending={false} failed={false} open={open} onOpenChange={setOpen} onSelectIssue={onSelect ?? vi.fn()} />;
}

describe('IssuesButton', () => {
  it('summarises the report', () => {
    const { rerender } = render(<Harness value={report} />);
    expect(screen.getByRole('button', { name: '2 problems' })).toBeInTheDocument();

    rerender(<Harness value={{ valid: true, errorCount: 0, warningCount: 0, issues: [] }} />);
    expect(screen.getByRole('button', { name: 'Ready to run' })).toBeInTheDocument();

    rerender(<Harness value={undefined} />);
    expect(screen.getByRole('button', { name: 'Checking' })).toBeInTheDocument();
  });

  it('lists issues and jumps to the step that has one', async () => {
    const onSelect = vi.fn();
    render(<Harness value={report} onSelect={onSelect} />);

    await userEvent.click(screen.getByRole('button', { name: '2 problems' }));
    const dialog = screen.getByRole('dialog', { name: 'Workflow problems' });
    expect(dialog).toHaveTextContent('Add an End step');

    // Workflow-wide issues have nowhere to jump to.
    expect(screen.getByRole('button', { name: /Add an End step/ })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /The No exit of "Check"/ }));
    expect(onSelect).toHaveBeenCalledWith(report.issues[1]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Escape', async () => {
    render(<Harness value={report} />);
    await userEvent.click(screen.getByRole('button', { name: '2 problems' }));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
