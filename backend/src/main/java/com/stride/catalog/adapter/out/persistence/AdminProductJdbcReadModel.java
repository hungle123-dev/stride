package com.stride.catalog.adapter.out.persistence;

import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.application.port.out.AdminProductReadModel;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Admin product screens read with plain SQL, straight into the result DTO (CQRS, CODE-STRUCTURE §7). */
@Component
@RequiredArgsConstructor
class AdminProductJdbcReadModel implements AdminProductReadModel {

    private static final String BY_ID_SQL = """
            SELECT id, name, line, gender, product_type, status, created_at
            FROM catalog.product_model
            WHERE id = :id
            """;

    private final JdbcClient jdbc;

    @Override
    public Optional<AdminProductResult> findById(ProductModelId id) {
        return jdbc.sql(BY_ID_SQL)
                .param("id", id.value())
                .query(AdminProductJdbcReadModel::toResult)
                .optional();
    }

    private static AdminProductResult toResult(ResultSet row, int rowNumber) throws SQLException {
        return new AdminProductResult(
                row.getObject("id", UUID.class),
                row.getString("name"),
                ProductLine.valueOf(row.getString("line")),
                Gender.valueOf(row.getString("gender")),
                ProductType.valueOf(row.getString("product_type")),
                ProductStatus.valueOf(row.getString("status")),
                row.getObject("created_at", OffsetDateTime.class).toInstant());
    }
}
