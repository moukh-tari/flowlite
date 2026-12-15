package com.flowlite.validation;

import com.flowlite.engine.NodeHandler;
import com.flowlite.engine.NodeHandlerRegistry;
import com.flowlite.workflow.NodeType;
import com.flowlite.workflow.WorkflowDefinition;
import com.flowlite.workflow.WorkflowEdge;
import com.flowlite.workflow.WorkflowNode;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Checks that a workflow can run: one start, at least one end, every exit
 * connected exactly once, no loops, and valid settings on every node.
 *
 * <p>Drafts may be saved with errors; only running requires a clean report.
 */
@Component
public class WorkflowValidator {

    private final NodeHandlerRegistry handlers;

    public WorkflowValidator(NodeHandlerRegistry handlers) {
        this.handlers = handlers;
    }

    public ValidationReport validate(WorkflowDefinition definition) {
        List<ValidationIssue> issues = new ArrayList<>();
        if (definition.nodes().isEmpty()) {
            issues.add(ValidationIssue.error("EMPTY_WORKFLOW", "Add a Start step to begin building the workflow."));
            return ValidationReport.of(issues);
        }

        checkUniqueIds(definition, issues);
        checkStartAndEnd(definition, issues);
        Map<String, WorkflowNode> nodes = definition.nodesById();
        List<WorkflowEdge> usableEdges = checkEdges(definition, nodes, issues);
        checkExits(definition, nodes, usableEdges, issues);
        checkLoops(nodes, usableEdges, issues);
        checkReachability(definition, usableEdges, issues);
        for (WorkflowNode node : nodes.values()) {
            issues.addAll(handlers.forType(node.type()).validateConfig(node));
        }
        return ValidationReport.of(issues);
    }

    private void checkUniqueIds(WorkflowDefinition definition, List<ValidationIssue> issues) {
        Set<String> seenNodes = new HashSet<>();
        for (WorkflowNode node : definition.nodes()) {
            if (!seenNodes.add(node.id())) {
                issues.add(ValidationIssue.nodeError(node.id(), "DUPLICATE_NODE_ID",
                        "Two steps share the id \"%s\".".formatted(node.id())));
            }
        }
        Set<String> seenEdges = new HashSet<>();
        for (WorkflowEdge edge : definition.edges()) {
            if (!seenEdges.add(edge.id())) {
                issues.add(ValidationIssue.edgeError(edge.id(), "DUPLICATE_EDGE_ID",
                        "Two connections share the id \"%s\".".formatted(edge.id())));
            }
        }
    }

    private void checkStartAndEnd(WorkflowDefinition definition, List<ValidationIssue> issues) {
        List<WorkflowNode> starts = definition.nodesOfType(NodeType.START);
        if (starts.isEmpty()) {
            issues.add(ValidationIssue.error("MISSING_START", "Add a Start step so the workflow knows where to begin."));
        }
        for (WorkflowNode extra : starts.stream().skip(1).toList()) {
            issues.add(ValidationIssue.nodeError(extra.id(), "MULTIPLE_START",
                    "A workflow can only have one Start step. Remove this one or the other."));
        }
        if (definition.nodesOfType(NodeType.END).isEmpty()) {
            issues.add(ValidationIssue.error("MISSING_END", "Add an End step so every path has somewhere to finish."));
        }
    }

    /** Reports broken edges and returns the ones the remaining checks can trust. */
    private List<WorkflowEdge> checkEdges(
            WorkflowDefinition definition, Map<String, WorkflowNode> nodes, List<ValidationIssue> issues) {
        List<WorkflowEdge> usable = new ArrayList<>();
        for (WorkflowEdge edge : definition.edges()) {
            WorkflowNode source = nodes.get(edge.source());
            WorkflowNode target = nodes.get(edge.target());
            if (source == null || target == null) {
                issues.add(ValidationIssue.edgeError(edge.id(), "EDGE_UNKNOWN_NODE",
                        "A connection points to a step that no longer exists."));
                continue;
            }
            if (source.id().equals(target.id())) {
                issues.add(ValidationIssue.edgeError(edge.id(), "EDGE_SELF_LOOP",
                        "\"%s\" connects to itself.".formatted(source.displayName())));
                continue;
            }
            if (target.type() == NodeType.START) {
                issues.add(ValidationIssue.edgeError(edge.id(), "START_HAS_INCOMING",
                        "Nothing can lead into the Start step."));
                continue;
            }
            NodeHandler handler = handlers.forType(source.type());
            if (!handler.exits().contains(edge.sourceHandle())) {
                String message = handler.exits().isEmpty()
                        ? "\"%s\" is an End step, so it can't lead anywhere.".formatted(source.displayName())
                        : "This connection leaves \"%s\" from an exit it doesn't have.".formatted(source.displayName());
                issues.add(ValidationIssue.edgeError(edge.id(), "EDGE_INVALID_EXIT", message));
                continue;
            }
            usable.add(edge);
        }
        return usable;
    }

    private void checkExits(
            WorkflowDefinition definition,
            Map<String, WorkflowNode> nodes,
            List<WorkflowEdge> edges,
            List<ValidationIssue> issues) {
        for (WorkflowNode node : nodes.values()) {
            NodeHandler handler = handlers.forType(node.type());
            for (String exit : handler.exits()) {
                List<WorkflowEdge> leaving = edges.stream()
                        .filter(edge -> edge.source().equals(node.id()) && edge.sourceHandle().equals(exit))
                        .toList();
                if (leaving.isEmpty()) {
                    String message = handler.exits().size() == 1
                            ? "\"%s\" isn't connected to a next step.".formatted(node.displayName())
                            : "The %s exit of \"%s\" isn't connected.".formatted(handler.exitLabel(exit), node.displayName());
                    issues.add(ValidationIssue.nodeError(node.id(), "EXIT_UNCONNECTED", message));
                } else if (leaving.size() > 1) {
                    String where = handler.exits().size() == 1
                            ? "\"%s\"".formatted(node.displayName())
                            : "The %s exit of \"%s\"".formatted(handler.exitLabel(exit), node.displayName());
                    issues.add(ValidationIssue.nodeError(node.id(), "EXIT_MULTIPLE",
                            where + " connects to more than one step. Keep one connection."));
                }
            }
        }
        definition.nodesOfType(NodeType.END).stream()
                .filter(end -> edges.stream().noneMatch(edge -> edge.target().equals(end.id())))
                .forEach(end -> issues.add(ValidationIssue.nodeWarning(end.id(), "END_UNUSED",
                        "Nothing leads to \"%s\".".formatted(end.displayName()))));
    }

    /** Workflows run forward only, so any cycle is an error. Reports the edge that closes each loop. */
    private void checkLoops(Map<String, WorkflowNode> nodes, List<WorkflowEdge> edges, List<ValidationIssue> issues) {
        Map<String, List<WorkflowEdge>> outgoing = new HashMap<>();
        edges.forEach(edge -> outgoing.computeIfAbsent(edge.source(), key -> new ArrayList<>()).add(edge));

        Set<String> done = new HashSet<>();
        Set<String> onPath = new HashSet<>();
        for (String root : nodes.keySet()) {
            if (done.contains(root)) {
                continue;
            }
            // Iterative depth-first search so very long chains can't overflow the stack.
            Deque<Frame> stack = new ArrayDeque<>();
            stack.push(new Frame(root, outgoing.getOrDefault(root, List.of())));
            onPath.add(root);
            while (!stack.isEmpty()) {
                Frame frame = stack.peek();
                if (frame.index < frame.edges.size()) {
                    WorkflowEdge edge = frame.edges.get(frame.index++);
                    String next = edge.target();
                    if (onPath.contains(next)) {
                        issues.add(ValidationIssue.edgeError(edge.id(), "LOOP",
                                "This connection creates a loop back to \"%s\". Workflows must always move forward."
                                        .formatted(nodes.get(next).displayName())));
                    } else if (!done.contains(next)) {
                        onPath.add(next);
                        stack.push(new Frame(next, outgoing.getOrDefault(next, List.of())));
                    }
                } else {
                    stack.pop();
                    onPath.remove(frame.nodeId);
                    done.add(frame.nodeId);
                }
            }
        }
    }

    private void checkReachability(WorkflowDefinition definition, List<WorkflowEdge> edges, List<ValidationIssue> issues) {
        var start = definition.startNode();
        if (start.isEmpty()) {
            return;
        }
        Set<String> reached = new LinkedHashSet<>();
        Deque<String> queue = new ArrayDeque<>(List.of(start.get().id()));
        while (!queue.isEmpty()) {
            String id = queue.poll();
            if (reached.add(id)) {
                edges.stream().filter(edge -> edge.source().equals(id)).forEach(edge -> queue.add(edge.target()));
            }
        }
        definition.nodes().stream()
                .filter(node -> !reached.contains(node.id()))
                .filter(node -> node.type() != NodeType.START && node.type() != NodeType.END)
                .forEach(node -> issues.add(ValidationIssue.nodeWarning(node.id(), "UNREACHABLE",
                        "\"%s\" can't be reached from Start, so it will never run.".formatted(node.displayName()))));
    }

    private static final class Frame {
        private final String nodeId;
        private final List<WorkflowEdge> edges;
        private int index;

        private Frame(String nodeId, List<WorkflowEdge> edges) {
            this.nodeId = nodeId;
            this.edges = edges;
        }
    }
}
