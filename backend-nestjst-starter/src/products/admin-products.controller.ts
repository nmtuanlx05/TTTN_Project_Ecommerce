import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { parseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductStatusDto } from './dto/update-product-status.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiErrors,
  ApiPaginatedEnvelope,
} from '../swagger/api-envelope.decorator';

// JwtAuthGuard đã bật toàn cục nên chỉ cần RolesGuard. Không có DELETE: "xóa" = ẩn qua PATCH :id/status.
@ApiTags('Products')
@ApiBearerAuth()
@Controller('admin/products')
@UseGuards(RolesGuard)
@Roles('ADMIN', 'STAFF')
export class AdminProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiPaginatedEnvelope()
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  @Get(':id')
  @ApiErrors(404)
  findOne(@Param('id', parseIdPipe) id: number) {
    return this.productsService.findOne(id);
  }

  @Post()
  @ApiErrors(409)
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Patch(':id')
  @ApiErrors(404, 409)
  update(
    @Param('id', parseIdPipe) id: number,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
  }

  @Patch(':id/status')
  @ApiErrors(404)
  updateStatus(
    @Param('id', parseIdPipe) id: number,
    @Body() { isActive }: UpdateProductStatusDto,
  ) {
    return this.productsService.updateStatus(id, isActive);
  }
}
