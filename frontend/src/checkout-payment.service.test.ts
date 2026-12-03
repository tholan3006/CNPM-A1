import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore, executeCheckoutPayment } from './cartStore';
import { SelectedProductPayload, UserProfile } from './types';

const MOCK_USER: UserProfile = {
  id: 'user-customer-01',
  email: 'customer@brewlite.com',
  fullName: 'Nguyễn Văn Khách',
  phone: '0901234567',
  role: 'CUSTOMER',
  loyaltyPoints: 10,
};

const SAMPLE_ITEM_M: SelectedProductPayload = {
  productId: 'prod-1',
  name: 'Cà phê sữa',
  imageUrl: '/images/ca-phe-sua.jpg',
  size: 'M',
  sizePriceOffset: 5000,
  selectedToppings: [{ id: 'top-1', name: 'Trân châu đen', price: 5000 }],
  quantity: 2,
  unitPrice: 45000,
  totalPrice: 90000,
};

describe('CheckoutPaymentService Unit Test - Task 8 (Thanh toán không tiền mặt)', () => {
  beforeEach(() => {
    useAppStore.getState().logout();
    useAppStore.getState().setAuth(MOCK_USER, 'mock-jwt-token');
  });

  it('1. Chặn thanh toán khi chưa đăng nhập và bảo lưu nguyên vẹn giỏ hàng', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);
    useAppStore.setState({ isLoggedIn: false, accessToken: null });

    await expect(
      executeCheckoutPayment({
        orderId: 'order-100',
        paymentMethod: 'E_WALLET',
        providerName: 'Ví điện tử MoMo',
        simulateFailure: false,
      })
    ).rejects.toThrow(/Vui lòng đăng nhập/);

    expect(useAppStore.getState().items).toHaveLength(1);
  });

  it('2. Mô phỏng thanh toán thất bại (simulateFailure = true): báo lỗi và BẢO LƯU 100% giỏ hàng', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-101', orderNumber: 'BL-101', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'FAILED',
          order: { id: 'order-101', orderNumber: 'BL-101', status: 'PAYMENT_FAILED' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    await expect(
      executeCheckoutPayment({
        orderId: 'order-101',
        paymentMethod: 'E_WALLET',
        providerName: 'Ví điện tử MoMo',
        simulateFailure: true,
      })
    ).rejects.toThrow(/Giao dịch bị từ chối/);

    expect(useAppStore.getState().items).toHaveLength(1);
    expect(useAppStore.getState().getTotalAmount()).toBe(90000);
  });

  it('3. Thanh toán Ví điện tử (E_WALLET - MoMo/VNPay/ZaloPay) thành công: đơn chuyển sang PAID và xóa giỏ hàng', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-102', orderNumber: '#BL-102', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'MOMO-TXN-102',
          loyaltyPoints: 19,
          order: { id: 'order-102', orderNumber: '#BL-102', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const result = await executeCheckoutPayment({
      orderId: 'order-102',
      paymentMethod: 'E_WALLET',
      providerName: 'Ví điện tử MoMo',
      simulateFailure: false,
    });

    expect(result.status).toBe('PAID');
    expect(result.paymentMethod).toBe('E_WALLET');
    expect(result.paymentProviderName).toBe('Ví điện tử MoMo');
    expect(result.orderNumber).toBe('#BL-102');
    expect(result.transactionId).toBe('MOMO-TXN-102');
    expect(useAppStore.getState().items).toHaveLength(0);
  });

  it('4. Thanh toán Thẻ ngân hàng (BANK_CARD - Visa/NAPAS) thành công: trả về thông tin xác nhận đơn PAID', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-103', orderNumber: '#BL-103', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'VISA-TXN-103',
          loyaltyPoints: 19,
          order: { id: 'order-103', orderNumber: '#BL-103', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const result = await executeCheckoutPayment({
      orderId: 'order-103',
      paymentMethod: 'BANK_CARD',
      providerName: 'Thẻ quốc tế Visa / Mastercard',
      simulateFailure: false,
    });

    expect(result.status).toBe('PAID');
    expect(result.paymentMethod).toBe('BANK_CARD');
    expect(result.paymentProviderName).toBe('Thẻ quốc tế Visa / Mastercard');
    expect(result.transactionId).toBe('VISA-TXN-103');
  });

  it('5. Thanh toán lại (Retry) sau khi thất bại: cho phép thanh toán thành công trên giỏ hàng đã bảo lưu', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: 'FAILED' }), { status: 201 })) as typeof fetch;

    await expect(
      executeCheckoutPayment({
        orderId: 'order-104',
        paymentMethod: 'E_WALLET',
        providerName: 'Cổng thanh toán VNPAY-QR',
        simulateFailure: true,
      })
    ).rejects.toThrow();
    expect(useAppStore.getState().items).toHaveLength(1);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-104', orderNumber: '#BL-104', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'VNPAY-TXN-104',
          order: { id: 'order-104', orderNumber: '#BL-104', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const retryResult = await executeCheckoutPayment({
      orderId: 'order-104',
      paymentMethod: 'E_WALLET',
      providerName: 'Cổng thanh toán VNPAY-QR',
      simulateFailure: false,
    });

    expect(retryResult.status).toBe('PAID');
    expect(useAppStore.getState().items).toHaveLength(0);
  });

  it('6. Cập nhật điểm tích lũy (loyaltyPoints) và lưu lastOrder vào Store sau khi PAID', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-105', orderNumber: '#BL-105', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'ZALO-TXN-105',
          loyaltyPoints: 25,
          order: { id: 'order-105', orderNumber: '#BL-105', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    await executeCheckoutPayment({
      orderId: 'order-105',
      paymentMethod: 'E_WALLET',
      providerName: 'Ví điện tử ZaloPay',
      simulateFailure: false,
    });

    expect(useAppStore.getState().user?.loyaltyPoints).toBe(25);
    expect(useAppStore.getState().lastOrder?.orderNumber).toBe('#BL-105');
    expect(useAppStore.getState().lastOrder?.status).toBe('PAID');
  });

  it('7. Ghi nhận đầy đủ ghi chú pha chế, hình thức phục vụ và số điện thoại nhận hàng', async () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-106', orderNumber: '#BL-106', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'NAPAS-TXN-106',
          order: { id: 'order-106', orderNumber: '#BL-106', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const notes = '[Mang đi] • SĐT: 0901234567 • Ít đá, nhiều sữa';
    const result = await executeCheckoutPayment({
      orderId: 'order-106',
      paymentMethod: 'BANK_CARD',
      providerName: 'Thẻ ATM nội địa (NAPAS)',
      simulateFailure: false,
      notes,
    });

    expect(result.notes).toBe(notes);
    expect(result.customerName).toBe('Nguyễn Văn Khách');
    expect(result.customerEmail).toBe('customer@brewlite.com');
  });

  it('8. Thanh toán Mua ngay (customItems): thanh toán đúng món chọn mua mà không làm mất món khác trong giỏ', async () => {
    useAppStore.getState().addItem({
      ...SAMPLE_ITEM_M,
      productId: 'prod-2',
      name: 'Americano',
      quantity: 1,
      unitPrice: 40000,
      totalPrice: 40000,
    });

    globalThis.fetch = (async (url: string | URL | Request) => {
      if (String(url).endsWith('/orders')) {
        return new Response(
          JSON.stringify({ id: 'order-107', orderNumber: '#BL-107', total: 90000 }),
          { status: 201 }
        );
      }
      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          transactionRef: 'DIRECT-TXN-107',
          order: { id: 'order-107', orderNumber: '#BL-107', status: 'PAID' },
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const result = await executeCheckoutPayment({
      orderId: 'order-107',
      paymentMethod: 'E_WALLET',
      providerName: 'Ví điện tử MoMo',
      simulateFailure: false,
      customItems: [SAMPLE_ITEM_M],
    });

    expect(result.status).toBe('PAID');
    expect(result.totalAmount).toBe(90000);
    expect(useAppStore.getState().items).toHaveLength(1);
    expect(useAppStore.getState().items[0].productId).toBe('prod-2');
  });
});
