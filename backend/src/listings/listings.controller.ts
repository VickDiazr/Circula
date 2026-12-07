import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { imageUploadOptions } from '../storage/images.service.js';
import { CreateListingDto, ListListingsQueryDto } from './dto/listings.dto.js';
import { ListingsService } from './listings.service.js';

@ApiTags('Publicaciones')
@ApiBearerAuth()
@Controller()
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get('listings')
  search(@Query() query: ListListingsQueryDto) {
    return this.listings.search(query);
  }

  @Get('me/listings')
  mine(@CurrentUser() user: AuthUser) {
    return this.listings.mine(user);
  }

  @Get('listings/:id')
  get(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.listings.get(id, user);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('images', 8, imageUploadOptions(8)))
  @Post('listings')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateListingDto, @UploadedFiles() files: Express.Multer.File[]) {
    return this.listings.create(user, dto, files);
  }

  @Patch('listings/:id/pause')
  pause(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.listings.pause(id, user);
  }

  @Patch('listings/:id/activate')
  activate(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.listings.activate(id, user);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('listings/:id')
  async remove(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    await this.listings.remove(id, user);
  }
}
