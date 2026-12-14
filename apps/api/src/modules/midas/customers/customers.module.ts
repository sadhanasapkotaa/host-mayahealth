import { Module } from '@nestjs/common';
import { IdentityModule } from '../../identity/identity.module.js';
import { MidasModule } from '../midas.module.js';
import { CustomersController } from './customers.controller.js';

@Module({
  imports: [MidasModule, IdentityModule],
  controllers: [CustomersController],
})
export class MidasCustomersModule {}
