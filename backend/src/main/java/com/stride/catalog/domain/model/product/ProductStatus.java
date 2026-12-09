package com.stride.catalog.domain.model.product;

/** Lifecycle DRAFT → PUBLISHED → ARCHIVED (GLOSSARY). Only a DRAFT can be published (M2-04). */
public enum ProductStatus {
    DRAFT,
    PUBLISHED,
    ARCHIVED
}
