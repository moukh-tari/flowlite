package com.flowlite.engine;

import com.flowlite.workflow.NodeType;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Looks up the handler for each node type, and fails fast if one is missing or duplicated. */
@Component
public class NodeHandlerRegistry {

    private final Map<NodeType, NodeHandler> handlers = new EnumMap<>(NodeType.class);

    public NodeHandlerRegistry(List<NodeHandler> handlers) {
        for (NodeHandler handler : handlers) {
            NodeHandler previous = this.handlers.putIfAbsent(handler.type(), handler);
            if (previous != null) {
                throw new IllegalStateException("Two handlers registered for " + handler.type());
            }
        }
        for (NodeType type : NodeType.values()) {
            if (!this.handlers.containsKey(type)) {
                throw new IllegalStateException("No handler registered for " + type);
            }
        }
    }

    public NodeHandler forType(NodeType type) {
        return handlers.get(type);
    }
}
