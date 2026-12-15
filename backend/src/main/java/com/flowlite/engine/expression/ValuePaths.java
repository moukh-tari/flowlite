package com.flowlite.engine.expression;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Looks up values in the run input with dotted paths such as
 * {@code order.customer.tier} or {@code items.0.sku}.
 */
public final class ValuePaths {

    /** Segments are letters, digits, '_' or '-'; the first must not be a digit. */
    private static final Pattern PATH = Pattern.compile("[A-Za-z_][\\w-]*(\\.[\\w-]+)*");

    private ValuePaths() {
    }

    public static boolean isValid(String path) {
        return path != null && PATH.matcher(path).matches();
    }

    /**
     * Returns the value at {@code path}, or empty when any segment is missing.
     * A JSON null counts as missing.
     */
    public static Optional<Object> resolve(Map<String, Object> root, String path) {
        if (!isValid(path)) {
            return Optional.empty();
        }
        Object current = root;
        for (String segment : path.split("\\.")) {
            current = switch (current) {
                case Map<?, ?> map -> map.get(segment);
                case List<?> list -> elementAt(list, segment);
                case null, default -> null;
            };
            if (current == null) {
                return Optional.empty();
            }
        }
        return Optional.of(current);
    }

    private static Object elementAt(List<?> list, String segment) {
        try {
            int index = Integer.parseInt(segment);
            return index >= 0 && index < list.size() ? list.get(index) : null;
        } catch (NumberFormatException notAnIndex) {
            return null;
        }
    }
}
