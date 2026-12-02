import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Logger,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  DomainEvents,
  type OrderCreatedEvent,
  type UserRegisteredEvent,
} from '../../common/events/domain-events';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';
import { TelegramService } from '../auth/telegram.service';

const MAX_LIST = 60;

/**
 * Уведомления администратору о новых заказах и пользователях: запись в админ-панели
 * и сообщение в Telegram всем администраторам, подключившим бота. Ошибка здесь не влияет
 * ни на заказ, ни на регистрацию — только пишется в лог.
 */
@Injectable()
export class AdminAlertsService {
  private readonly logger = new Logger(AdminAlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  @OnEvent(DomainEvents.OrderCreated)
  async onOrderCreated({ orderId }: OrderCreatedEvent): Promise<void> {
    await this.safely('order.created', async () => {
      const order = await this.prisma.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          user: { select: { email: true } },
          items: { select: { productTitle: true, quantity: true } },
        },
      });
      const sum = `${Math.round(order.total / 100)} сом`;
      const items = order.items.map((item) => `${item.productTitle} ×${item.quantity}`).join(', ');
      const how = order.paymentMethod === 'ONLINE' ? 'онлайн' : 'наличными';
      await this.alert({
        type: 'order.created',
        title: `Новый заказ ${order.orderNumber} на ${sum}`,
        message: `${order.recipientName}, ${order.recipientPhone} · ${how}. ${items}`.slice(0, 590),
        entityType: 'order',
        entityId: order.id,
      });
    });
  }

  @OnEvent(DomainEvents.UserRegistered)
  async onUserRegistered({ userId, method }: UserRegisteredEvent): Promise<void> {
    await this.safely('user.registered', async () => {
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, firstName: true, lastName: true },
      });
      const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
      await this.alert({
        type: 'user.registered',
        title: 'Новый пользователь',
        message: `${name ? `${name}, ` : ''}${user.email} (${method === 'google' ? 'через Google' : 'по почте'})`,
        entityType: 'user',
        entityId: userId,
      });
    });
  }

  private async alert(input: {
    type: string;
    title: string;
    message: string;
    entityType: string;
    entityId: string;
  }): Promise<void> {
    await this.prisma.adminNotification.create({ data: input });
    if (!this.telegram.enabled) return;
    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN', telegramChatId: { not: null }, deletedAt: null },
      select: { telegramChatId: true },
    });
    await Promise.all(
      admins.map((admin) =>
        this.telegram
          .sendMessage(admin.telegramChatId!, `OKU24 · ${input.title}\n${input.message}`)
          .catch((error: Error) => this.logger.warn(`Telegram alert failed: ${error.message}`)),
      ),
    );
  }

  private async safely(event: string, handler: () => Promise<void>): Promise<void> {
    try {
      await handler();
    } catch (error) {
      this.logger.error(
        `Failed to create admin alert for ${event}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async list() {
    const [items, unread] = await Promise.all([
      this.prisma.adminNotification.findMany({
        orderBy: { createdAt: 'desc' },
        take: MAX_LIST,
      }),
      this.prisma.adminNotification.count({ where: { readAt: null } }),
    ]);
    return { items, unread };
  }

  async unread() {
    return { unread: await this.prisma.adminNotification.count({ where: { readAt: null } }) };
  }

  async markRead(id: string) {
    await this.prisma.adminNotification.updateMany({
      where: { id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async markAllRead() {
    await this.prisma.adminNotification.updateMany({
      where: { readAt: null },
      data: { readAt: new Date() },
    });
  }
}

@ApiTags('admin / notifications')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/notifications')
export class AdminAlertsController {
  constructor(private readonly alerts: AdminAlertsService) {}

  @Get()
  list() {
    return this.alerts.list();
  }

  @Get('unread-count')
  unread() {
    return this.alerts.unread();
  }

  @Post('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  readAll() {
    return this.alerts.markAllRead();
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  read(@Param('id', ParseUUIDPipe) id: string) {
    return this.alerts.markRead(id);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [AdminAlertsController],
  providers: [AdminAlertsService],
})
export class AdminAlertsModule {}
