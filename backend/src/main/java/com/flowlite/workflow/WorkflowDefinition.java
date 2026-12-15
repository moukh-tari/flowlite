package com.flowlite.workflow;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/** The graph of a workflow: its nodes and the edges between them. */
public record WorkflowDefinition(
        @NotNull @Size(max = 200) List<@Valid @NotNull WorkflowNode> nodes,
        @NotNull @Size(max = 400) List<@Valid @NotNull WorkflowEdge> edges) {

    public WorkflowDefinition {
        nodes = nodes == null ? List.of() : List.copyOf(nodes);
        edges = edges == null ? List.of() : List.copyOf(edges);
    }

    public static WorkflowDefinition empty() {
        return new WorkflowDefinition(List.of(), List.of());
    }

    /** Nodes keyed by id. When ids repeat, the first node wins (validation reports the duplicate). */
    public Map<String, WorkflowNode> nodesById() {
        return nodes.stream().collect(Collectors.toMap(
                WorkflowNode::id, Function.identity(), (first, second) -> first, java.util.LinkedHashMap::new));
    }

    public List<WorkflowEdge> outgoing(String nodeId) {
        return edges.stream().filter(edge -> edge.source().equals(nodeId)).toList();
    }

    public List<WorkflowEdge> incoming(String nodeId) {
        return edges.stream().filter(edge -> edge.target().equals(nodeId)).toList();
    }

    public List<WorkflowNode> nodesOfType(NodeType type) {
        return nodes.stream().filter(node -> node.type() == type).toList();
    }

    public Optional<WorkflowNode> startNode() {
        List<WorkflowNode> starts = nodesOfType(NodeType.START);
        return starts.size() == 1 ? Optional.of(starts.getFirst()) : Optional.empty();
    }
}
