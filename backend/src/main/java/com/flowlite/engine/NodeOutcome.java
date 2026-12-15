package com.flowlite.engine;

/**
 * What a node did. {@code exit} names the edge to follow next; null means the
 * run stops here. {@code summary} is a one-line description for the run panel.
 */
public record NodeOutcome(String exit, String summary) {

    public static final String DEFAULT_EXIT = "";

    public static NodeOutcome next(String summary) {
        return new NodeOutcome(DEFAULT_EXIT, summary);
    }

    public static NodeOutcome branch(boolean result, String summary) {
        return new NodeOutcome(Boolean.toString(result), summary);
    }

    public static NodeOutcome stop(String summary) {
        return new NodeOutcome(null, summary);
    }

    public boolean stops() {
        return exit == null;
    }
}
