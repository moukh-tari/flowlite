package com.flowlite.common;

/** The client edited an older version of a workflow than the one stored. */
public class VersionConflictException extends RuntimeException {

    public VersionConflictException(String message) {
        super(message);
    }
}
