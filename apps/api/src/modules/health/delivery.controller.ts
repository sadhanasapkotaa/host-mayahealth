import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { DeliveryService } from './delivery.service.js';
type CustomerRequest = { user: { memberId: string } };
type StaffRequest = { user: { pharmacyId: string } };
@Controller('delivery')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}
  @Get('addresses')
  @UseGuards(JwtAuthGuard)
  addresses(@Req() req: CustomerRequest) {
    return this.delivery.addresses(req.user.memberId);
  }
  @Post('addresses')
  @UseGuards(JwtAuthGuard)
  add(@Req() req: CustomerRequest, @Body() body: unknown) {
    return this.delivery.saveAddress(req.user.memberId, body);
  }
  @Patch('addresses/:id')
  @UseGuards(JwtAuthGuard)
  edit(
    @Req() req: CustomerRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.delivery.saveAddress(req.user.memberId, body, id);
  }
  @Patch('addresses/:id/default')
  @UseGuards(JwtAuthGuard)
  preferred(@Req() req: CustomerRequest, @Param('id') id: string) {
    return this.delivery.defaultAddress(req.user.memberId, id);
  }
  @Delete('addresses/:id')
  @UseGuards(JwtAuthGuard)
  remove(@Req() req: CustomerRequest, @Param('id') id: string) {
    return this.delivery.deleteAddress(req.user.memberId, id);
  }
  @Get('orders')
  @UseGuards(JwtAuthGuard)
  orders(@Req() req: CustomerRequest) {
    return this.delivery.customerOrders(req.user.memberId);
  }
  @Get('staff/members/:memberId/addresses')
  @UseGuards(StaffJwtGuard)
  memberAddresses(@Param('memberId') memberId: string) {
    return this.delivery.addresses(memberId);
  }
  @Get('staff/orders')
  @UseGuards(StaffJwtGuard)
  staffOrders(@Req() req: StaffRequest) {
    return this.delivery.staffOrders(req.user.pharmacyId);
  }
  @Post('staff/orders')
  @UseGuards(StaffJwtGuard)
  create(
    @Req() req: StaffRequest,
    @Body() body: Parameters<DeliveryService['createOrder']>[1],
  ) {
    return this.delivery.createOrder(req.user, body);
  }
  @Patch('staff/orders/:id')
  @UseGuards(StaffJwtGuard)
  update(
    @Req() req: StaffRequest,
    @Param('id') id: string,
    @Body() body: Parameters<DeliveryService['updateOrder']>[2],
  ) {
    return this.delivery.updateOrder(req.user.pharmacyId, id, body);
  }
}
