import { Module } from "@nestjs/common";

import { AdminCoursesController, AdminSectionsController } from "./admin-courses.controller.js";
import { CoursesService } from "./courses.service.js";

/** Content authoring in the admin (TS §4.2, §5.3): courses and sections [M2-02]. */
@Module({
  controllers: [AdminCoursesController, AdminSectionsController],
  providers: [CoursesService],
})
export class ContentModule {}
