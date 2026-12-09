package com.stride.catalog.adapter.in.web.response;

import com.stride.catalog.application.port.in.result.CategoryNodeResult;
import java.util.List;
import java.util.UUID;

/** JSON shape of a category node. */
public record CategoryNodeResponse(
        UUID id, String slug, String name, String path, List<CategoryNodeResponse> children) {

    public static CategoryNodeResponse from(CategoryNodeResult result) {
        return new CategoryNodeResponse(
                result.id(),
                result.slug(),
                result.name(),
                result.path(),
                result.children().stream().map(CategoryNodeResponse::from).toList());
    }
}
