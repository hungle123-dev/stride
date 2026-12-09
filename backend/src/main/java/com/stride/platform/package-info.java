/**
 * Technical concerns shared by all modules (web errors, response envelope, clock). May use Spring.
 * OPEN so that adapters of every module may use it; it must never depend on a business module.
 */
@ApplicationModule(displayName = "Platform", type = ApplicationModule.Type.OPEN)
package com.stride.platform;

import org.springframework.modulith.ApplicationModule;
