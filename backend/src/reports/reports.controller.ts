import { Body, Controller, Param, Post, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { imageUploadOptions } from '../storage/images.service.js';
import { CreateReportDto } from './dto/reports.dto.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Reportes')
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images', 8, imageUploadOptions(8)))
  @Post('reservations/:id/report')
  create(
    @Param('id', ParseIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReportDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.reports.create(user, id, dto, files);
  }
}
