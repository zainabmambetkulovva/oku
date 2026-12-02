import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DomainEventsModule } from './common/events/events.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';
import { createValidationPipe } from './common/pipes/validation.pipe';
import { throttlerHooks } from './common/throttle/throttle-options';
import { Env, validateEnv } from './config/env';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './modules/health/health.module';
import { MailModule } from './modules/mail/mail.module';
import { AuditModule } from './modules/audit/audit.module';
import { CacheModule } from './modules/cache/cache.module';
import { StorageModule } from './modules/storage/storage.module';
import { AudiobooksModule } from './modules/audiobooks/audiobooks.module';
import { ListeningModule } from './modules/listening/listening.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { StoreReviewsModule } from './modules/store-reviews/store-reviews.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { SiteSettingsModule } from './modules/site-settings/site-settings.module';
import { AdminAlertsModule } from './modules/admin-alerts/admin-alerts.module';
import { SiteContentModule } from './modules/site-content/site-content.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { NewsletterModule } from './modules/newsletter/newsletter.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { BooksModule } from './modules/books/books.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { CartModule } from './modules/cart/cart.module';
import { OrdersModule } from './modules/orders/orders.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      cache: true,
      // Если main.ts уже нашёл ошибку в настройках (config/preflight.ts), не падать при
      // загрузке модуля: main.ts сам ответит 503 с подсказкой. Иначе — строгая проверка
      validate: (config) =>
        (globalThis as { __okuEnvError?: Error | null }).__okuEnvError
          ? (config as Env)
          : validateEnv(config),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [
          {
            ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
            limit: config.get('THROTTLE_LIMIT', { infer: true }),
          },
        ],
        // Сервер сайта со служебным ключом не ограничивается; на Vercel считаем по адресу посетителя
        ...throttlerHooks(
          config.get('INTERNAL_API_TOKEN', { infer: true }),
          Boolean(process.env.VERCEL),
        ),
      }),
    }),
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot(),
    DomainEventsModule,
    PrismaModule,
    MailModule,
    CacheModule,
    StorageModule,
    AuditModule,
    HealthModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    BooksModule,
    AudiobooksModule,
    ListeningModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    FavoritesModule,
    ReviewsModule,
    QuotesModule,
    SiteContentModule,
    AdminAlertsModule,
    SiteSettingsModule,
    AssistantModule,
    StoreReviewsModule,
    NotificationsModule,
    NewsletterModule,
    AdminModule,
    AnalyticsModule,
  ],
  providers: [
    // Порядок важен: лимит запросов → проверка токена → проверка роли.
    // Все маршруты закрыты по умолчанию, открытые помечены @Public().
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
  ],
})
export class AppModule {}
