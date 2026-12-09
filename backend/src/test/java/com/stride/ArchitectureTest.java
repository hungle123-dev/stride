package com.stride;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.web.bind.annotation.RestController;

/** Dependency rules D1–D8 (ARCHITECTURE §6.1, CODE-STRUCTURE §9). */
@AnalyzeClasses(packages = "com.stride", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    @ArchTest
    static final ArchRule SHAREDKERNEL_IS_PLAIN_JAVA = classes()
            .that()
            .resideInAPackage("com.stride.sharedkernel..")
            .and()
            .doNotHaveSimpleName("package-info")
            .should()
            .onlyDependOnClassesThat()
            .resideInAnyPackage("java..", "com.stride.sharedkernel..")
            .allowEmptyShould(true); // added when two modules first share a concept

    @ArchTest
    static final ArchRule DOMAIN_IS_PURE = classes()
            .that()
            .resideInAPackage("com.stride.*.domain..")
            .should()
            .onlyDependOnClassesThat()
            .resideInAnyPackage("java..", "com.stride.sharedkernel..", "..domain..")
            .allowEmptyShould(true); // M1 only reads; the first aggregate arrives with its first write use case

    @ArchTest
    static final ArchRule APPLICATION_IS_FRAMEWORK_FREE = classes()
            .that()
            .resideInAPackage("..application..")
            .should()
            .onlyDependOnClassesThat()
            .resideInAnyPackage(
                    "java..", "jakarta.transaction..", "com.stride.sharedkernel..", "..domain..", "..application..");

    @ArchTest
    static final ArchRule CORE_DOES_NOT_KNOW_ADAPTERS = noClasses()
            .that()
            .resideInAnyPackage("..domain..", "..application..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage("..adapter..", "..config..");

    @ArchTest
    static final ArchRule API_EXPOSES_NO_INTERNALS = classes()
            .that()
            .resideInAPackage("com.stride.*.api..")
            .and()
            .doNotHaveSimpleName("package-info")
            .should()
            .onlyDependOnClassesThat()
            .resideInAnyPackage("java..", "com.stride.sharedkernel..", "com.stride.*.api..")
            .allowEmptyShould(true); // no module publishes an api package yet (M1)

    @ArchTest
    static final ArchRule CONTROLLERS_ONLY_IN_WEB_ADAPTER =
            classes().that().areAnnotatedWith(RestController.class).should().resideInAPackage("..adapter.in.web..");

    @ArchTest
    static final ArchRule JPA_ONLY_IN_PERSISTENCE_ADAPTER = noClasses()
            .that()
            .resideOutsideOfPackages("..adapter.out.persistence..", "com.stride.platform..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("jakarta.persistence..");
}
