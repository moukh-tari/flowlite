package com.flowlite.engine;

import com.flowlite.engine.handler.StartNodeHandler;
import com.flowlite.validation.InvalidWorkflowException;
import com.flowlite.validation.ValidationReport;
import com.flowlite.validation.WorkflowValidator;
import com.flowlite.workflow.WorkflowDefinition;
import com.flowlite.workflow.WorkflowEdge;
import com.flowlite.workflow.WorkflowNode;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Runs a workflow from its Start step, following one exit per step until an
 * End step is reached or a step fails.
 *
 * <p>The engine knows nothing about specific node types: it asks the handler
 * for each step what to do and which exit to take.
 */
@Service
public class WorkflowEngine {

    private final NodeHandlerRegistry handlers;
    private final WorkflowValidator validator;
    private final EngineProperties properties;
    private final Clock clock;

    public WorkflowEngine(
            NodeHandlerRegistry handlers, WorkflowValidator validator, EngineProperties properties, Clock clock) {
        this.handlers = handlers;
        this.validator = validator;
        this.properties = properties;
        this.clock = clock;
    }

    /**
     * Runs the workflow.
     *
     * @param input the data to run with; when null, the Start step's test input is used
     * @throws InvalidWorkflowException if the workflow has validation errors
     */
    public ExecutionResult execute(WorkflowDefinition definition, Map<String, Object> input) {
        ValidationReport report = validator.validate(definition);
        if (!report.valid()) {
            throw new InvalidWorkflowException(report);
        }

        Map<String, WorkflowNode> nodes = definition.nodesById();
        WorkflowNode start = definition.startNode().orElseThrow();
        Map<String, Object> runInput = input != null ? input : StartNodeHandler.testInput(start);

        Instant startedAt = clock.instant();
        long runStarted = System.nanoTime();
        ExecutionContext context = new ExecutionContext(runInput, clock);
        List<StepResult> steps = new ArrayList<>();
        List<String> traversed = new ArrayList<>();
        String error = null;

        WorkflowNode current = start;
        while (current != null) {
            if (steps.size() >= properties.maxSteps()) {
                error = "Stopped after %d steps.".formatted(properties.maxSteps());
                context.enterNode(null);
                context.log(LogLevel.ERROR, error);
                break;
            }
            context.enterNode(current.id());
            NodeHandler handler = handlers.forType(current.type());
            long stepStarted = System.nanoTime();
            NodeOutcome outcome;
            try {
                outcome = handler.execute(current, context);
            } catch (NodeExecutionException failure) {
                context.log(LogLevel.ERROR, failure.getMessage());
                steps.add(step(steps.size() + 1, current, StepStatus.FAILED, null, failure.getMessage(), stepStarted));
                error = "\"%s\" failed: %s".formatted(current.displayName(), failure.getMessage());
                break;
            }
            steps.add(step(steps.size() + 1, current, StepStatus.SUCCEEDED, outcome.exit(), outcome.summary(), stepStarted));
            if (outcome.stops()) {
                break;
            }
            WorkflowEdge edge = nextEdge(definition, current, outcome.exit());
            traversed.add(edge.id());
            current = nodes.get(edge.target());
        }

        RunStatus status = error == null ? RunStatus.SUCCEEDED : RunStatus.FAILED;
        return new ExecutionResult(
                status,
                startedAt,
                millisSince(runStarted),
                context.outcome(),
                error,
                List.copyOf(steps),
                nodeStatuses(definition, steps),
                List.copyOf(traversed),
                context.logs());
    }

    private static WorkflowEdge nextEdge(WorkflowDefinition definition, WorkflowNode node, String exit) {
        // Validation guarantees exactly one edge per exit.
        return definition.outgoing(node.id()).stream()
                .filter(edge -> edge.sourceHandle().equals(exit))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No edge for exit '" + exit + "' of " + node.id()));
    }

    private static StepResult step(
            int order, WorkflowNode node, StepStatus status, String exit, String summary, long startedNanos) {
        String exitName = exit == null || exit.isEmpty() ? null : exit;
        return new StepResult(order, node.id(), node.type(), node.displayName(), status, exitName, summary,
                millisSince(startedNanos));
    }

    private static Map<String, StepStatus> nodeStatuses(WorkflowDefinition definition, List<StepResult> steps) {
        Map<String, StepStatus> statuses = new LinkedHashMap<>();
        definition.nodes().forEach(node -> statuses.put(node.id(), StepStatus.SKIPPED));
        steps.forEach(step -> statuses.put(step.nodeId(), step.status()));
        return statuses;
    }

    private static double millisSince(long startedNanos) {
        return Math.round((System.nanoTime() - startedNanos) / 1_000.0) / 1_000.0;
    }
}
