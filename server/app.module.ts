import { Module, type DynamicModule } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module.js";
import { OrbitModule } from "./orbit/orbit.module.js";
import { HealthController } from "./health.controller.js";
import { FrontendModule } from "./frontend.module.js";

@Module({})
export class AppModule {
  static register(dist: string | false): DynamicModule {
    return {
      module: AppModule,
      // Register the SPA fallback after every API controller.
      imports: [DatabaseModule, OrbitModule, FrontendModule.register(dist)],
      controllers: [HealthController],
    };
  }
}
