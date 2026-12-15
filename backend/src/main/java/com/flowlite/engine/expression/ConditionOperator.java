package com.flowlite.engine.expression;

import com.flowlite.engine.NodeExecutionException;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;

/**
 * The comparisons a condition node can make between a value from the input
 * and the value typed into the node.
 *
 * <p>Text comparisons are exact (case-sensitive). Equality compares numbers
 * numerically when both sides are numbers, so {@code 10} equals {@code 10.0}.
 */
public enum ConditionOperator {

    EQUALS("equals", true, false),
    NOT_EQUALS("does not equal", true, false),
    GREATER_THAN("is greater than", true, true),
    GREATER_OR_EQUAL("is at least", true, true),
    LESS_THAN("is less than", true, true),
    LESS_OR_EQUAL("is at most", true, true),
    CONTAINS("contains", true, false),
    IS_EMPTY("is empty", false, false),
    IS_NOT_EMPTY("is not empty", false, false);

    private final String phrase;
    private final boolean needsValue;
    private final boolean numeric;

    ConditionOperator(String phrase, boolean needsValue, boolean numeric) {
        this.phrase = phrase;
        this.needsValue = needsValue;
        this.numeric = numeric;
    }

    public String phrase() {
        return phrase;
    }

    public boolean needsValue() {
        return needsValue;
    }

    public boolean numeric() {
        return numeric;
    }

    public static Optional<ConditionOperator> parse(String name) {
        if (name == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(valueOf(name.strip()));
        } catch (IllegalArgumentException unknown) {
            return Optional.empty();
        }
    }

    /**
     * Evaluates the operator.
     *
     * @param field    the path being tested, used in error messages
     * @param actual   the value found in the input, empty when the path is missing
     * @param expected the value typed into the node (ignored by the emptiness checks)
     * @throws NodeExecutionException when the field is missing or not a number where one is needed
     */
    public boolean evaluate(String field, Optional<Object> actual, String expected) {
        if (this == IS_EMPTY) {
            return actual.map(ConditionOperator::isEmptyValue).orElse(true);
        }
        if (this == IS_NOT_EMPTY) {
            return !actual.map(ConditionOperator::isEmptyValue).orElse(true);
        }
        Object value = actual.orElseThrow(() -> new NodeExecutionException(
                "The input has no value at \"%s\".".formatted(field)));
        return switch (this) {
            case EQUALS -> areEqual(value, expected);
            case NOT_EQUALS -> !areEqual(value, expected);
            case CONTAINS -> contains(value, expected);
            case GREATER_THAN -> compare(field, value, expected) > 0;
            case GREATER_OR_EQUAL -> compare(field, value, expected) >= 0;
            case LESS_THAN -> compare(field, value, expected) < 0;
            case LESS_OR_EQUAL -> compare(field, value, expected) <= 0;
            case IS_EMPTY, IS_NOT_EMPTY -> throw new IllegalStateException("handled above");
        };
    }

    /** Parses a number the way conditions do, or returns empty if the text is not one. */
    public static Optional<BigDecimal> toNumber(Object value) {
        if (value instanceof Number number) {
            return Optional.of(new BigDecimal(number.toString()));
        }
        if (value instanceof String text && !text.isBlank()) {
            try {
                return Optional.of(new BigDecimal(text.strip()));
            } catch (NumberFormatException notNumeric) {
                return Optional.empty();
            }
        }
        return Optional.empty();
    }

    private static boolean areEqual(Object value, String expected) {
        if (value instanceof Number) {
            Optional<BigDecimal> left = toNumber(value);
            Optional<BigDecimal> right = toNumber(expected);
            if (left.isPresent() && right.isPresent()) {
                return left.get().compareTo(right.get()) == 0;
            }
        }
        if (value instanceof Boolean bool) {
            return bool.toString().equalsIgnoreCase(expected.strip());
        }
        return value.toString().equals(expected);
    }

    private static boolean contains(Object value, String expected) {
        if (value instanceof Collection<?> items) {
            return items.stream().anyMatch(item -> item != null && areEqual(item, expected));
        }
        if (value instanceof Map<?, ?> map) {
            return map.containsKey(expected);
        }
        return value.toString().contains(expected);
    }

    private static int compare(String field, Object value, String expected) {
        BigDecimal left = toNumber(value).orElseThrow(() -> new NodeExecutionException(
                "Expected a number at \"%s\" but found %s.".formatted(field, describe(value))));
        BigDecimal right = toNumber(expected).orElseThrow(() -> new NodeExecutionException(
                "The comparison value \"%s\" is not a number.".formatted(expected)));
        return left.compareTo(right);
    }

    private static boolean isEmptyValue(Object value) {
        return switch (value) {
            case String text -> text.isBlank();
            case Collection<?> items -> items.isEmpty();
            case Map<?, ?> map -> map.isEmpty();
            default -> false;
        };
    }

    private static String describe(Object value) {
        return value instanceof String ? "\"" + value + "\"" : String.valueOf(value);
    }
}
