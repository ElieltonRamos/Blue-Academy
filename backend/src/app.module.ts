import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CompanyModule } from './modules/company/company.module';
import { PlansModule } from './modules/plans/plans.module';
import { VouchersModule } from './modules/vouchers/vouchers.module';
import { CustomersModule } from './modules/customers/customers.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { ChargesModule } from './modules/charges/charges.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { PagarmeModule } from './modules/payments/pagarme/pagarme.module';
import { PrismaModule } from './core/database/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsersModule,
    CompanyModule,
    PlansModule,
    VouchersModule,
    CustomersModule,
    SubscriptionsModule,
    ChargesModule,
    CheckoutModule,
    PagarmeModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
