import { FileUp, Menu, Play, Save, SlidersHorizontal } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import type { ValidationIssue } from '../api/types';
import { Button, IconButton } from '../components/Button';
import { IssuesButton } from './IssuesButton';
import type { WorkflowEditor } from './useWorkflowEditor';

interface TopbarProps {
  editor: WorkflowEditor;
  issuesOpen: boolean;
  onIssuesOpenChange: (open: boolean) => void;
  onSelectIssue: (issue: ValidationIssue) => void;
  onSave: () => void;
  onRun: () => void;
  onImport: (file: File) => void;
  onToggleLibrary: () => void;
  onToggleInspector: () => void;
}

export function Topbar(props: TopbarProps) {
  const { editor } = props;
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) props.onImport(file);
  };

  const saveState = !editor.loaded
    ? ''
    : editor.isNew
      ? 'Not saved yet'
      : editor.dirty
        ? 'Unsaved changes'
        : 'All changes saved';

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-ink/10 bg-paper px-2 sm:gap-3 sm:px-4">
      <IconButton label="Show workflows" onClick={props.onToggleLibrary} className="lg:hidden">
        <Menu className="size-4" />
      </IconButton>

      <span className="hidden shrink-0 items-center gap-2 pr-1 sm:flex">
        <img src="/favicon.svg" alt="" className="size-7" />
        <span className="hidden text-[0.9375rem] font-bold tracking-tight text-ink sm:inline">FlowLite</span>
      </span>

      <span aria-hidden="true" className="hidden h-6 w-px bg-rule sm:block" />

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <input
          aria-label="Workflow name"
          value={editor.name}
          maxLength={120}
          onChange={(event) => editor.setName(event.target.value)}
          placeholder="Name this workflow"
          className="min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-ink hover:border-rule focus:border-route focus:bg-paper focus:outline-none sm:max-w-80"
        />
        <span
          className={`hidden shrink-0 text-2xs md:inline ${editor.dirty ? 'text-caution' : 'text-slate'}`}
          role="status"
          data-testid="save-state"
        >
          {saveState}
        </span>
      </div>

      <IssuesButton
        report={editor.validation}
        pending={editor.validationPending}
        failed={editor.validationError != null}
        open={props.issuesOpen}
        onOpenChange={props.onIssuesOpenChange}
        onSelectIssue={props.onSelectIssue}
      />

      <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={onFile} data-testid="import-input" />
      <div className="hidden md:block">
        <Button variant="ghost" icon={<FileUp className="size-3.5" />} onClick={() => fileInput.current?.click()}>
          Import
        </Button>
      </div>
      <IconButton label="Import workflow file" className="md:hidden" onClick={() => fileInput.current?.click()}>
        <FileUp className="size-4" />
      </IconButton>

      <IconButton label="Show settings" onClick={props.onToggleInspector} className="xl:hidden">
        <SlidersHorizontal className="size-4" />
      </IconButton>

      <IconButton
        label="Save"
        className="sm:hidden"
        onClick={props.onSave}
        disabled={!editor.loaded || editor.saving || (!editor.dirty && !editor.isNew)}
      >
        <Save className="size-4" />
      </IconButton>
      <div className="hidden sm:block">
        <Button
          icon={<Save className="size-3.5" />}
          onClick={props.onSave}
          busy={editor.saving && !editor.running}
          disabled={!editor.loaded || (!editor.dirty && !editor.isNew)}
          title="Save (Ctrl+S)"
        >
          Save
        </Button>
      </div>
      <Button
        variant="primary"
        icon={<Play className="size-3.5" />}
        onClick={props.onRun}
        busy={editor.running}
        disabled={!editor.loaded}
        title="Save and run (Ctrl+Enter)"
      >
        Run
      </Button>
    </header>
  );
}
