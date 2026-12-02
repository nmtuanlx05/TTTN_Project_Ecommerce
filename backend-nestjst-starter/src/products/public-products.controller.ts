import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { QueryPublicProductsDto } from './dto/query-public-products.dto';
import { ProductsService } from './products.service';
import { ApiTags } from '@nestjs/swagger';
import {
  ApiErrors,
  ApiPaginatedEnvelope,
} from '../swagger/api-envelope.decorator';

// API công khai cho storefront, không cần đăng nhập; chỉ trả sản phẩm đang bán
@ApiTags('Products')
@Public()
@Controller('products')
export class PublicProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiPaginatedEnvelope()
  findAll(@Query() query: QueryPublicProductsDto) {
    return this.productsService.findAllPublic(query);
  }

  @Get(':slug')
  @ApiErrors(404)
  findOne(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }
}
