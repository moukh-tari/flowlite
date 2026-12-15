import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, useReactFlow, type Connection, type Edge } from '@xyflow/react';
import { useCallback, type DragEvent } from 'react';
import type { NodeType } from '../api/types';
import { checkConnection, createStep, type StepNode, type TrackEdge } from '../workflow/graph';
import { STEP_COLOURS } from './colours';
import { edgeTypes } from './edges/TrackEdgeView';
import { nodeTypes } from './nodes/StepNodeView';
import { DND_TYPE } from './Palette';
import type { WorkflowEditor } from './useWorkflowEditor';

const NODE_WIDTH = 224;
const NODE_HEIGHT = 64;

/** The React Flow canvas: drop steps from the palette, connect them, and see the run trace. */
export function Canvas({ editor }: { editor: WorkflowEditor }) {
  const { screenToFlowPosition } = useReactFlow();
  const { nodes, edges, addStep } = editor;

  const onDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(DND_TYPE)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      const type = event.dataTransfer.getData(DND_TYPE) as NodeType;
      if (!type) return;
      event.preventDefault();
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addStep(createStep(type, { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 }, nodes));
    },
    [screenToFlowPosition, addStep, nodes],
  );

  const isValidConnection = useCallback(
    (connection: Connection | Edge) => checkConnection(connection as Connection | TrackEdge, nodes as StepNode[]).ok,
    [nodes],
  );

  return (
    <div className="relative h-full w-full" onDragOver={onDragOver} onDrop={onDrop}>
      <ReactFlow<StepNode, TrackEdge>
        nodes={nodes}
        edges={edges}
        onNodesChange={editor.onNodesChange}
        onEdgesChange={editor.onEdgesChange}
        onConnect={editor.onConnect}
        isValidConnection={isValidConnection}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: 'track' }}
        deleteKeyCode={['Backspace', 'Delete']}
        fitView
        fitViewOptions={{ padding: '6%', maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={1.75}
        snapToGrid
        snapGrid={[10, 10]}
        aria-label="Workflow canvas"
      >
        <Background variant={BackgroundVariant.Lines} gap={40} color="#d8e0e3" />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          className="!hidden md:!block"
          nodeColor={(node) => STEP_COLOURS[(node.type as NodeType) ?? 'LOG']}
          nodeBorderRadius={6}
          maskColor="rgb(230 236 238 / 0.7)"
          ariaLabel="Overview of the workflow"
          style={{ width: 168, height: 112 }}
        />
      </ReactFlow>

      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="max-w-xs rounded-xl border border-dashed border-mist bg-paper/80 p-5 text-center">
            <p className="text-sm font-bold text-ink">The canvas is empty</p>
            <p className="mt-1 text-xs text-slate">Add a Start step from the left, then connect the steps that follow it.</p>
          </div>
        </div>
      )}
    </div>
  );
}
