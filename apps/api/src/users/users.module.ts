import { Module } from "@nestjs/common";

import { AppAuthModule } from "../app-auth/app-auth.module.js";
import { EmailModule } from "../email/email.module.js";
import { AdminUsersController } from "./admin-users.controller.js";
import { InvitationsController } from "./invitations.controller.js";
import { InvitationsService } from "./invitations.service.js";
import { UsersService } from "./users.service.js";

/** App users: admin management and invitations (TS §5.3, §6.1). */
@Module({
  imports: [EmailModule, AppAuthModule],
  controllers: [AdminUsersController, InvitationsController],
  providers: [UsersService, InvitationsService],
})
export class UsersModule {}
