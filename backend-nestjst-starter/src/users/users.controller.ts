import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateAvatarDto } from './dto/update-avatar.dto';
import { parseIdPipe } from '../common/pipes/parse-id.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthUser } from '../auth/auth.types';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiErrors,
  ApiPaginatedEnvelope,
} from '../swagger/api-envelope.decorator';

// JwtAuthGuard đã bật toàn cục nên chỉ cần RolesGuard. Mặc định chỉ ADMIN: route mới quên khai báo @Roles
// cũng không bị mở cho mọi user đã đăng nhập. Endpoint cho nhiều role hơn phải ghi đè @Roles ở cấp method.
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(RolesGuard)
@Roles('ADMIN')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiErrors(409)
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @ApiPaginatedEnvelope()
  findAll(@Query() query: QueryUsersDto) {
    return this.usersService.findAll(query);
  }

  // Phải khai báo trước các route ':id'. Mọi user đã đăng nhập đều dùng được (ghi đè @Roles của class), chỉ sửa chính mình.
  @Patch('me/avatar')
  @Roles('ADMIN', 'STAFF', 'CUSTOMER')
  @ApiErrors(404)
  updateMyAvatar(
    @CurrentUser() user: AuthUser,
    @Body() updateAvatarDto: UpdateAvatarDto,
  ) {
    return this.usersService.updateAvatar(user.id, updateAvatarDto);
  }

  @Get(':id')
  @ApiErrors(404)
  findOne(@Param('id', parseIdPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @ApiErrors(404)
  update(
    @Param('id', parseIdPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.usersService.update(id, updateUserDto, actor.id);
  }

  @Patch(':id/status')
  @ApiErrors(404)
  updateStatus(
    @Param('id', parseIdPipe) id: number,
    @Body() updateUserStatusDto: UpdateUserStatusDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.usersService.updateStatus(id, updateUserStatusDto, actor.id);
  }
}
