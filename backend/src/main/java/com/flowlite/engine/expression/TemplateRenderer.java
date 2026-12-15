package com.flowlite.engine.expression;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import tools.jackson.databind.json.JsonMapper;

/**
 * Fills {@code {{path}}} placeholders in a message with values from the run
 * input. Missing values render as an empty string and are reported so the
 * caller can warn about them.
 */
public final class TemplateRenderer {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{\\s*([^{}]*?)\\s*}}");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private TemplateRenderer() {
    }

    public record Rendered(String text, List<String> missingPaths) {
    }

    public static Rendered render(String template, Map<String, Object> values) {
        List<String> missing = new ArrayList<>();
        Matcher matcher = PLACEHOLDER.matcher(template);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String path = matcher.group(1);
            String replacement = ValuePaths.resolve(values, path)
                    .map(TemplateRenderer::format)
                    .orElseGet(() -> {
                        missing.add(path);
                        return "";
                    });
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return new Rendered(out.toString(), List.copyOf(missing));
    }

    /** Placeholder paths in a template, including ones with invalid syntax. */
    public static List<String> placeholders(String template) {
        List<String> paths = new ArrayList<>();
        Matcher matcher = PLACEHOLDER.matcher(template);
        while (matcher.find()) {
            paths.add(matcher.group(1));
        }
        return paths;
    }

    private static String format(Object value) {
        if (value instanceof Map<?, ?> || value instanceof List<?>) {
            return JSON.writeValueAsString(value);
        }
        return value.toString();
    }
}
