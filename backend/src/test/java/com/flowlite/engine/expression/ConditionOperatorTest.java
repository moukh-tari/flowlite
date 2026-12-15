package com.flowlite.engine.expression;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.flowlite.engine.NodeExecutionException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ConditionOperatorTest {

    private static boolean eval(ConditionOperator operator, Object actual, String expected) {
        return operator.evaluate("field", Optional.ofNullable(actual), expected);
    }

    @ParameterizedTest
    @CsvSource({
            "GREATER_THAN,     1840.5, 1000, true",
            "GREATER_THAN,     1000,   1000, false",
            "GREATER_OR_EQUAL, 1000,   1000, true",
            "LESS_THAN,        7.9,    8,    true",
            "LESS_OR_EQUAL,    8.0,    8,    true",
            "LESS_OR_EQUAL,    8.01,   8,    false",
    })
    void comparesNumbers(ConditionOperator operator, double actual, String expected, boolean result) {
        assertThat(eval(operator, actual, expected)).isEqualTo(result);
    }

    @Test
    void numericStringsCompareAsNumbers() {
        assertThat(eval(ConditionOperator.GREATER_THAN, "12", "9")).isTrue();
    }

    @Test
    void equalityIsNumericForNumbersAndExactForText() {
        assertThat(eval(ConditionOperator.EQUALS, 10, "10.0")).isTrue();
        assertThat(eval(ConditionOperator.EQUALS, "urgent", "urgent")).isTrue();
        assertThat(eval(ConditionOperator.EQUALS, "Urgent", "urgent")).isFalse();
        assertThat(eval(ConditionOperator.NOT_EQUALS, "low", "urgent")).isTrue();
        assertThat(eval(ConditionOperator.EQUALS, true, "TRUE")).isTrue();
    }

    @Test
    void containsWorksOnTextListsAndObjects() {
        assertThat(eval(ConditionOperator.CONTAINS, "Checkout page returns 502", "502")).isTrue();
        assertThat(eval(ConditionOperator.CONTAINS, List.of("vip", "beta"), "beta")).isTrue();
        assertThat(eval(ConditionOperator.CONTAINS, List.of(1, 2, 3), "2")).isTrue();
        assertThat(eval(ConditionOperator.CONTAINS, Map.of("coupon", "X"), "coupon")).isTrue();
        assertThat(eval(ConditionOperator.CONTAINS, List.of("vip"), "beta")).isFalse();
    }

    @Test
    void emptinessTreatsMissingBlankAndEmptyCollectionsAsEmpty() {
        assertThat(eval(ConditionOperator.IS_EMPTY, null, "")).isTrue();
        assertThat(eval(ConditionOperator.IS_EMPTY, "  ", "")).isTrue();
        assertThat(eval(ConditionOperator.IS_EMPTY, List.of(), "")).isTrue();
        assertThat(eval(ConditionOperator.IS_EMPTY, 0, "")).isFalse();
        assertThat(eval(ConditionOperator.IS_NOT_EMPTY, "note", "")).isTrue();
        assertThat(eval(ConditionOperator.IS_NOT_EMPTY, null, "")).isFalse();
    }

    @Test
    void missingFieldsFailComparisons() {
        assertThatThrownBy(() -> eval(ConditionOperator.EQUALS, null, "x"))
                .isInstanceOf(NodeExecutionException.class)
                .hasMessage("The input has no value at \"field\".");
    }

    @Test
    void nonNumericValuesFailNumericComparisons() {
        assertThatThrownBy(() -> eval(ConditionOperator.LESS_THAN, "cold", "8"))
                .isInstanceOf(NodeExecutionException.class)
                .hasMessage("Expected a number at \"field\" but found \"cold\".");
    }

    @Test
    void parsesOperatorNames() {
        assertThat(ConditionOperator.parse(" EQUALS ")).contains(ConditionOperator.EQUALS);
        assertThat(ConditionOperator.parse("equals")).isEmpty();
        assertThat(ConditionOperator.parse(null)).isEmpty();
    }
}
