/**
 * Shared kernel: the few concepts every module understands the same way (errors now; Money, events later). Plain Java
 * only (ArchUnit). OPEN so that every module may use its sub-packages (CODE-STRUCTURE §4).
 */
@ApplicationModule(displayName = "Shared kernel", type = ApplicationModule.Type.OPEN)
package com.stride.sharedkernel;

import org.springframework.modulith.ApplicationModule;
