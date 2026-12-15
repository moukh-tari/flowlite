package com.flowlite.workflow;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body of create and update calls. {@code version} is the version the client
 * last loaded; when given on update, a mismatch is rejected with 409.
 */
public record WorkflowRequest(
        @NotBlank(message = "Give the workflow a name.") @Size(max = 120, message = "Names can be up to 120 characters.") String name,
        @Size(max = 500, message = "Descriptions can be up to 500 characters.") String description,
        @NotNull(message = "The workflow definition is missing.") @Valid WorkflowDefinition definition,
        Long version) {
}
