import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get() //localhost:3000/
  @ApiExcludeEndpoint() // scaffold Hello World, không đưa vào tài liệu API
  getHello(): string {
    return this.appService.getHello();
  }
}
