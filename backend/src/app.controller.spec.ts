import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController & AppService (Task 1 - Health & Monorepo Entry)', () => {
  let appController: AppController;
  let appService: AppService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = module.get<AppController>(AppController);
    appService = module.get<AppService>(AppService);
  });

  describe('AppService.getHello', () => {
    it('trả về thông tin trạng thái server, version, timestamp ISO và danh sách endpoints', () => {
      const result = appService.getHello();

      expect(result).toEqual({
        status: 'success',
        message: 'Hello World! BrewLite API is running.',
        project: 'BrewLite - Digital Coffee & Cashless Payment',
        version: '1.0.0',
        timestamp: expect.any(String),
        endpoints: {
          docs: '/api/docs',
          products: '/api/products',
          ordersMe: '/api/orders/me',
        },
      });
      expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
    });
  });

  describe('AppController.getHello', () => {
    it('gọi AppService.getHello và trả về payload health check hợp lệ', () => {
      const spy = jest.spyOn(appService, 'getHello');

      const response = appController.getHello();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(response.status).toBe('success');
      expect(response.version).toBe('1.0.0');
      expect(response.endpoints.ordersMe).toBe('/api/orders/me');
    });
  });
});
