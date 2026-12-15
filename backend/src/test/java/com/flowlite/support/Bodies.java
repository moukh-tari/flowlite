package com.flowlite.support;

/** JSON request bodies for API tests. */
public final class Bodies {

    private Bodies() {
    }

    /** start -> over 100? -> yes: warn + end "Needs review" / no: end "Approved". */
    public static final String ORDER_DEFINITION = """
            {
              "nodes": [
                {"id": "start", "type": "START", "label": "New order", "position": {"x": 0, "y": 100},
                 "config": {"input": {"order": {"id": "SO-9", "total": 320}}}},
                {"id": "check", "type": "CONDITION", "label": "Over 100?", "position": {"x": 250, "y": 100},
                 "config": {"field": "order.total", "operator": "GREATER_THAN", "value": "100"}},
                {"id": "warn", "type": "LOG", "label": "Flag it", "position": {"x": 500, "y": 0},
                 "config": {"level": "WARN", "message": "Order {{order.id}} is over the limit"}},
                {"id": "review", "type": "END", "label": "Review", "position": {"x": 750, "y": 0},
                 "config": {"outcome": "Needs review"}},
                {"id": "approved", "type": "END", "label": "Approved", "position": {"x": 500, "y": 200},
                 "config": {"outcome": "Approved"}}
              ],
              "edges": [
                {"id": "e1", "source": "start", "target": "check"},
                {"id": "e2", "source": "check", "target": "warn", "sourceHandle": "true"},
                {"id": "e3", "source": "warn", "target": "review"},
                {"id": "e4", "source": "check", "target": "approved", "sourceHandle": "false"}
              ]
            }
            """;

    public static final String INCOMPLETE_DEFINITION = """
            {"nodes": [{"id": "start", "type": "START", "label": "Start", "position": {"x": 0, "y": 0}}], "edges": []}
            """;

    public static String workflow(String name, String definition) {
        return "{\"name\": \"%s\", \"description\": \"Test workflow\", \"definition\": %s}".formatted(name, definition);
    }

    public static String workflow(String name, String definition, long version) {
        return "{\"name\": \"%s\", \"definition\": %s, \"version\": %d}".formatted(name, definition, version);
    }
}
