package com.flowlite.workflow;

/** Where a node sits on the editor canvas. The engine ignores it. */
public record Position(double x, double y) {

    public static final Position ORIGIN = new Position(0, 0);
}
