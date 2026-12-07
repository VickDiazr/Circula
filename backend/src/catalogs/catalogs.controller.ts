import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

@ApiTags('Catálogos')
@Public()
@Controller()
export class CatalogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('categories')
  categories() {
    return this.prisma.category.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true } });
  }

  @Get('zones')
  zones() {
    return this.prisma.zone.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true, city: true } });
  }

  @Get('plans')
  plans() {
    return this.prisma.plan.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, code: true, name: true, priceMonthly: true, maxActiveListings: true },
    });
  }
}
