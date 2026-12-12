import { Module } from "@nestjs/common";

import { AppAuthModule } from "../app-auth/app-auth.module.js";
import { TermsModule } from "../terms/terms.module.js";
import { MeController } from "./me.controller.js";

/** `/me`: the signed-in user's profile, devices and terms (TS §5.2). */
@Module({
  imports: [AppAuthModule, TermsModule],
  controllers: [MeController],
})
export class MeModule {}
