package com.stride;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

class ModularityTest {

    private final ApplicationModules modules = ApplicationModules.of(StrideApplication.class);

    @Test
    void modulesRespectBoundaries() {
        modules.verify(); // only <module>.api is visible to other modules; no cycles (ARCHITECTURE §5.3)
    }

    @Test
    void writeModuleDocumentation() {
        new Documenter(modules).writeModulesAsPlantUml().writeIndividualModulesAsPlantUml();
    }
}
