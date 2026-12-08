import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { HouseholdsModule } from '../households/households.module';
import {
  CalendarsAdminController,
  CalendarsController,
  GoogleCallbackController,
} from './calendars.controller';
import { CalendarsService } from './calendars.service';

@Module({
  imports: [HouseholdsModule, AppointmentsModule],
  controllers: [CalendarsController, GoogleCallbackController, CalendarsAdminController],
  providers: [CalendarsService],
  exports: [CalendarsService],
})
export class CalendarsModule {}
