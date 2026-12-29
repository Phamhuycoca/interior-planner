import { Module, type DynamicModule } from "@nestjs/common";
import { FrontendController, FRONTEND_DIST } from "./frontend.controller.js";

@Module({})
export class FrontendModule {
  static register(dist: string | false): DynamicModule {
    return {
      module: FrontendModule,
      controllers: [FrontendController],
      providers: [{ provide: FRONTEND_DIST, useValue: dist }],
    };
  }
}
