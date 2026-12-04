import { Module } from '@nestjs/common';
import { SurgeryStepsController } from './surgery-steps.controller.js';
import { SurgeryStepsService } from './surgery-steps.service.js';

@Module({
  controllers: [SurgeryStepsController],
  providers: [SurgeryStepsService],
  exports: [SurgeryStepsService],
})
export class SurgeryStepsModule {}
