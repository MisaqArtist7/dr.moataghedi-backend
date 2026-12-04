import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import {
  settingKeySchema,
  upsertSiteSettingSchema,
  type UpsertSiteSettingInput,
} from './site-settings.schemas.js';
import { SiteSettingsService } from './site-settings.service.js';

@Controller('settings')
export class SiteSettingsController {
  constructor(private readonly siteSettingsService: SiteSettingsService) {}

  @Public()
  @Get()
  findAll() {
    return this.siteSettingsService.findAll();
  }

  @Public()
  @Get(':key')
  findByKey(@Param('key', { schema: settingKeySchema }) key: string) {
    return this.siteSettingsService.findByKey(key);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Put(':key')
  @ResponseMessage('Setting saved successfully')
  upsert(
    @Param('key', { schema: settingKeySchema }) key: string,
    @Body({ schema: upsertSiteSettingSchema }) body: UpsertSiteSettingInput,
    @CurrentUser() user: User,
  ) {
    return this.siteSettingsService.upsert(key, body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete(':key')
  @ResponseMessage('Setting deleted successfully')
  remove(@Param('key', { schema: settingKeySchema }) key: string) {
    return this.siteSettingsService.remove(key);
  }
}
