package com.flowlite.workflow;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;

/**
 * One step in a workflow. {@code config} holds the type-specific settings
 * (for example the field and operator of a condition) and is interpreted by
 * the matching node handler, so new node types need no schema change.
 */
public record WorkflowNode(
        @NotBlank @Size(max = 64) String id,
        @NotNull NodeType type,
        @Size(max = 80) String label,
        Position position,
        Map<String, Object> config) {

    public WorkflowNode {
        label = label == null ? "" : label.strip();
        position = position == null ? Position.ORIGIN : position;
        config = config == null ? Map.of() : Map.copyOf(withoutNulls(config));
    }

    /** Label to show in logs and messages, falling back to the node type. */
    public String displayName() {
        if (!label.isEmpty()) {
            return label;
        }
        String name = type.name().toLowerCase();
        return Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }

    /** Reads a config value as trimmed text, or an empty string if it is absent. */
    public String text(String key) {
        Object value = config.get(key);
        return value == null ? "" : value.toString().strip();
    }

    private static Map<String, Object> withoutNulls(Map<String, Object> source) {
        var copy = new java.util.LinkedHashMap<String, Object>();
        source.forEach((key, value) -> {
            if (key != null && value != null) {
                copy.put(key, value);
            }
        });
        return copy;
    }
}
