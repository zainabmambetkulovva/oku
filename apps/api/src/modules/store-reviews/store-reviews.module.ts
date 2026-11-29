import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Ip,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Trim } from '../../common/validation/decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export class CreateStoreReviewDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  authorName: string;

  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text: string;

  /** Дата отзыва, YYYY-MM-DD */
  @IsDateString({ strict: true })
  reviewedAt: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateStoreReviewDto extends PartialType(CreateStoreReviewDto) {}

interface Actor {
  id: string;
  ip?: string;
}

/** Отзывы о магазине: показываются каруселью на главной, ведутся в админке. */
@Injectable()
export class StoreReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  publicList() {
    return this.prisma.storeReview.findMany({
      where: { isActive: true },
      orderBy: [{ reviewedAt: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, authorName: true, text: true, reviewedAt: true },
      take: 30,
    });
  }

  adminList() {
    return this.prisma.storeReview.findMany({
      orderBy: [{ reviewedAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async create(dto: CreateStoreReviewDto, actor: Actor) {
    const review = await this.prisma.storeReview.create({
      data: { ...dto, reviewedAt: new Date(dto.reviewedAt) },
    });
    await this.log('store-review.create', review.id, actor, undefined, review);
    return review;
  }

  async update(id: string, dto: UpdateStoreReviewDto, actor: Actor) {
    const before = await this.find(id);
    const review = await this.prisma.storeReview.update({
      where: { id },
      data: { ...dto, reviewedAt: dto.reviewedAt ? new Date(dto.reviewedAt) : undefined },
    });
    await this.log('store-review.update', id, actor, before, review);
    return review;
  }

  async remove(id: string, actor: Actor) {
    const before = await this.find(id);
    await this.prisma.storeReview.delete({ where: { id } });
    await this.log('store-review.delete', id, actor, before, undefined);
  }

  private async find(id: string) {
    const review = await this.prisma.storeReview.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  private log(action: string, entityId: string, actor: Actor, oldData: unknown, newData: unknown) {
    return this.audit.log({
      actorId: actor.id,
      action,
      entityType: 'store-review',
      entityId,
      oldData,
      newData,
      ipAddress: actor.ip,
    });
  }
}

@ApiTags('store reviews')
@Public()
@Controller('store-reviews')
export class StoreReviewsController {
  constructor(private readonly reviews: StoreReviewsService) {}

  @Get()
  list() {
    return this.reviews.publicList();
  }
}

@ApiTags('admin / store reviews')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/store-reviews')
export class AdminStoreReviewsController {
  constructor(private readonly reviews: StoreReviewsService) {}

  @Get()
  list() {
    return this.reviews.adminList();
  }

  @Post()
  create(@Body() dto: CreateStoreReviewDto, @AuthUser() user: AuthenticatedUser, @Ip() ip: string) {
    return this.reviews.create(dto, { id: user.id, ip });
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStoreReviewDto,
    @AuthUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.reviews.update(id, dto, { id: user.id, ip });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @AuthUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.reviews.remove(id, { id: user.id, ip });
  }
}

@Module({
  controllers: [StoreReviewsController, AdminStoreReviewsController],
  providers: [StoreReviewsService],
})
export class StoreReviewsModule {}
