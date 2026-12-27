import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickCleanupService } from './click-cleanup.service.js';
import { ClickFailure } from './click-failure.entity.js';
import { Click } from './click.entity.js';
import { DevicesService } from './devices.service.js';
import { LinkDevice } from './link-device.entity.js';
import { Link } from './link.entity.js';
import { LinksController } from './links.controller.js';
import { LinksService } from './links.service.js';
import { LocationService } from './location.service.js';
import { RedirectController } from './redirect.controller.js';
import { RetiredCode } from './retired-code.entity.js';
import { StatsService } from './stats.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Link,
      Click,
      ClickFailure,
      LinkDevice,
      RetiredCode,
    ]),
  ],
  controllers: [LinksController, RedirectController],
  providers: [
    LinksService,
    StatsService,
    DevicesService,
    LocationService,
    ClickCleanupService,
  ],
})
export class LinksModule {}
