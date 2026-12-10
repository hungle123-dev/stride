package com.stride.catalog.adapter.in.web;

import com.stride.catalog.adapter.in.web.request.CreateDraftProductRequest;
import com.stride.catalog.adapter.in.web.response.AdminProductResponse;
import com.stride.catalog.application.service.AdminProductQueryService;
import com.stride.catalog.application.service.CreateDraftProductService;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.platform.web.ApiResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Admin product endpoints (ADM-01). Nginx basic auth guards /api/v1/admin/ until login exists (ADM-15). */
@RestController
@RequestMapping("/api/v1/admin/products")
@RequiredArgsConstructor
class AdminProductController {

    private final CreateDraftProductService createDraftProduct;
    private final AdminProductQueryService adminProductQueries;

    /** 201 with Location (API-GUIDELINES §2). */
    @PostMapping
    ResponseEntity<ApiResponse<AdminProductResponse>> create(@Valid @RequestBody CreateDraftProductRequest request) {
        var created = createDraftProduct.create(request.toCommand());
        URI location = ServletUriComponentsBuilder.fromCurrentRequestUri()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(ApiResponse.of(AdminProductResponse.from(created)));
    }

    @GetMapping("/{productId}")
    ApiResponse<AdminProductResponse> get(@PathVariable UUID productId) {
        return ApiResponse.of(AdminProductResponse.from(adminProductQueries.get(new ProductModelId(productId))));
    }
}
