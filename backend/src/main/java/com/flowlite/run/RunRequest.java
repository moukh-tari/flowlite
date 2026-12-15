package com.flowlite.run;

import java.util.Map;

/** Optional body when starting a run. Without {@code input}, the Start step's test input is used. */
public record RunRequest(Map<String, Object> input) {
}
