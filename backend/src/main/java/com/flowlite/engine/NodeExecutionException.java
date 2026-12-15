package com.flowlite.engine;

/** A node could not finish, usually because the input data was not what it expected. */
public class NodeExecutionException extends RuntimeException {

    public NodeExecutionException(String message) {
        super(message);
    }
}
