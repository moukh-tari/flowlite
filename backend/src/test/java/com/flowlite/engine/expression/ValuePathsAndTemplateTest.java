package com.flowlite.engine.expression;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ValuePathsAndTemplateTest {

    private final Map<String, Object> input = Map.of(
            "order", Map.of(
                    "id", "SO-7",
                    "customer", Map.of("name", "Brightline"),
                    "items", List.of(Map.of("sku", "A-1"), Map.of("sku", "B-2"))));

    @Test
    void resolvesNestedPathsAndListIndexes() {
        assertThat(ValuePaths.resolve(input, "order.customer.name")).contains("Brightline");
        assertThat(ValuePaths.resolve(input, "order.items.1.sku")).contains("B-2");
    }

    @Test
    void missingSegmentsResolveToEmpty() {
        assertThat(ValuePaths.resolve(input, "order.customer.email")).isEmpty();
        assertThat(ValuePaths.resolve(input, "order.items.9.sku")).isEmpty();
        assertThat(ValuePaths.resolve(input, "order.id.length")).isEmpty();
        assertThat(ValuePaths.resolve(input, "order.items.first")).isEmpty();
    }

    @Test
    void jsonNullCountsAsMissing() {
        Map<String, Object> withNull = new HashMap<>();
        withNull.put("note", null);
        assertThat(ValuePaths.resolve(withNull, "note")).isEmpty();
    }

    @Test
    void validatesPathSyntax() {
        assertThat(ValuePaths.isValid("order.total")).isTrue();
        assertThat(ValuePaths.isValid("ticket.customer-plan")).isTrue();
        assertThat(ValuePaths.isValid("items.0")).isTrue();
        assertThat(ValuePaths.isValid("order total")).isFalse();
        assertThat(ValuePaths.isValid(".total")).isFalse();
        assertThat(ValuePaths.isValid("")).isFalse();
    }

    @Test
    void rendersPlaceholdersWithOrWithoutSpaces() {
        var rendered = TemplateRenderer.render("{{order.id}} for {{ order.customer.name }}", input);

        assertThat(rendered.text()).isEqualTo("SO-7 for Brightline");
        assertThat(rendered.missingPaths()).isEmpty();
    }

    @Test
    void rendersObjectsAsJsonAndReportsMissingValues() {
        var rendered = TemplateRenderer.render("Items: {{order.items.0}} / {{order.coupon}}", input);

        assertThat(rendered.text()).isEqualTo("Items: {\"sku\":\"A-1\"} / ");
        assertThat(rendered.missingPaths()).containsExactly("order.coupon");
    }

    @Test
    void leavesTextWithoutPlaceholdersAlone() {
        assertThat(TemplateRenderer.render("Price is $5 {not a placeholder}", input).text())
                .isEqualTo("Price is $5 {not a placeholder}");
    }
}
