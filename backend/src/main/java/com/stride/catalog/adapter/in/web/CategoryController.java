package com.stride.catalog.adapter.in.web;

import com.stride.catalog.adapter.in.web.response.CategoryNodeResponse;
import com.stride.catalog.application.service.CategoryQueryService;
import com.stride.platform.web.ApiResponse;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
class CategoryController {

    private final CategoryQueryService categoryQueries;

    /** Mega menu data (NAV-03, NAV-04). Changes rarely, so shared caches may keep it for a minute. */
    @GetMapping("/tree")
    ResponseEntity<ApiResponse<List<CategoryNodeResponse>>> tree() {
        var tree = categoryQueries.visibleTree().stream()
                .map(CategoryNodeResponse::from)
                .toList();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(1)).cachePublic())
                .body(ApiResponse.of(tree));
    }
}
