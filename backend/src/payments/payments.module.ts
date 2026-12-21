import { AuthModule } from "../auth/auth.module";
import { Module } from "@nestjs/common";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { PlansController } from "./plans.controller";
import { RevenueShareController } from "./revenue-share.controller";
import { RevenueShareService } from "./revenue-share.service";
import { GatewayVerificationService } from "./gateway-verification.service";

@Module({
  imports: [AuthModule],
  controllers: [PaymentsController, PlansController, RevenueShareController],
  providers: [PaymentsService, RevenueShareService, GatewayVerificationService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
