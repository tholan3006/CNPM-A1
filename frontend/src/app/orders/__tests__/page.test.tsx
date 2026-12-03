import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import OrderHistoryPage from '@/app/orders/page';
import { useAppStore } from '@/cartStore';

vi.mock('@/components/Navbar', () => ({
  Navbar: () => <nav data-testid="mock-navbar">Navbar</nav>,
}));

vi.mock('@/components/AuthModal', () => ({
  AuthModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="mock-auth-modal">AuthModal</div> : null,
}));

const sampleOrders = [
  {
    id: 'ord-1',
    orderNumber: 'ORD-100001',
    userId: 'user-1',
    customerName: 'Phan Vũ Việt Quang',
    customerPhone: '0901234567',
    status: 'PAID' as const,
    subtotal: 55000,
    discountAmount: 5000,
    total: 50000,
    notes: 'Ít đường, nhiều đá',
    createdAt: '2026-12-03T07:00:00.000Z',
    items: [
      {
        id: 'item-1',
        productId: 'prod-1',
        productName: 'Cà phê sữa',
        imageUrl: '/images/ca-phe-sua.jpg',
        size: 'M' as const,
        basePrice: 35000,
        qty: 1,
        lineTotal: 55000,
        toppings: [{ id: 'top-1', name: 'Trân châu đen', price: 10000 }],
      },
    ],
    payments: [
      {
        id: 'pay-1',
        idempotencyKey: 'idem-1',
        amount: 50000,
        method: 'E_WALLET' as const,
        status: 'SUCCESS' as const,
        transactionRef: 'MOMO-8888',
        createdAt: '2026-12-03T07:00:05.000Z',
      },
    ],
  },
  {
    id: 'ord-2',
    orderNumber: 'ORD-100002',
    userId: 'user-1',
    customerName: 'Phan Vũ Việt Quang',
    customerPhone: '0901234567',
    status: 'READY' as const,
    subtotal: 45000,
    discountAmount: 0,
    total: 45000,
    createdAt: '2026-12-03T06:30:00.000Z',
    items: [
      {
        id: 'item-2',
        productId: 'prod-2',
        productName: 'Trà đào',
        imageUrl: '',
        size: 'L' as const,
        basePrice: 39000,
        qty: 1,
        lineTotal: 45000,
        toppings: [],
      },
    ],
    payments: [
      {
        id: 'pay-2',
        idempotencyKey: 'idem-2',
        amount: 45000,
        method: 'BANK_CARD' as const,
        status: 'SUCCESS' as const,
        transactionRef: 'CARD-9999',
        createdAt: '2026-12-03T06:30:05.000Z',
      },
    ],
  },
  {
    id: 'ord-3',
    orderNumber: 'ORD-100003',
    userId: 'user-1',
    customerName: 'Phan Vũ Việt Quang',
    status: 'PREPARING' as const,
    subtotal: 40000,
    discountAmount: 0,
    total: 40000,
    createdAt: '2026-12-03T06:00:00.000Z',
    items: [],
    payments: [],
  },
];

describe('OrderHistoryPage (Task 9 - Trang lịch sử đơn hàng)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({
      isLoggedIn: false,
      accessToken: null,
      user: null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hiển thị yêu cầu đăng nhập và mở AuthModal khi chưa đăng nhập', async () => {
    const user = userEvent.setup();
    render(<OrderHistoryPage />);

    expect(await screen.findByText('Vui lòng đăng nhập tài khoản')).toBeInTheDocument();
    const loginBtn = screen.getByRole('button', { name: 'Đăng nhập ngay' });
    await user.click(loginBtn);

    expect(screen.getByTestId('mock-auth-modal')).toBeInTheDocument();
  });

  it('tải và hiển thị danh sách đơn hàng của khách hàng kèm chi tiết món, ghi chú, thanh toán', async () => {
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-customer-token',
      user: {
        id: 'user-1',
        email: 'quang@brewlite.com',
        fullName: 'Phan Vũ Việt Quang',
        role: 'CUSTOMER',
        loyaltyPoints: 100,
      },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleOrders,
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<OrderHistoryPage />);

    expect(await screen.findByText('Mã đơn: #ORD-100001')).toBeInTheDocument();
    expect(screen.getByText('Mã đơn: #ORD-100002')).toBeInTheDocument();
    expect(screen.getByText('Cà phê sữa')).toBeInTheDocument();
    expect(screen.getByText('Ít đường, nhiều đá')).toBeInTheDocument();
    expect(screen.getByText('Ví điện tử')).toBeInTheDocument();
    expect(screen.getByText('(MOMO-8888)')).toBeInTheDocument();
    expect(screen.getByText('Thẻ ngân hàng')).toBeInTheDocument();
    expect(screen.getByText(/Giảm giá khuyến mãi:/)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/orders\/me$/),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-customer-token',
          'x-user-id': 'user-1',
        }),
      }),
    );
  });

  it('hiển thị trạng thái rỗng khi khách hàng chưa có đơn hàng nào', async () => {
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-customer-token',
      user: {
        id: 'user-1',
        email: 'quang@brewlite.com',
        fullName: 'Phan Vũ Việt Quang',
        role: 'CUSTOMER',
        loyaltyPoints: 0,
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    );

    render(<OrderHistoryPage />);

    expect(await screen.findByText('Chưa có đơn hàng nào')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Xem thực đơn/i })).toHaveAttribute('href', '/');
  });

  it('lọc đơn hàng chính xác theo các tab trạng thái', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-customer-token',
      user: {
        id: 'user-1',
        email: 'quang@brewlite.com',
        fullName: 'Phan Vũ Việt Quang',
        role: 'CUSTOMER',
        loyaltyPoints: 100,
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => sampleOrders,
      }),
    );

    render(<OrderHistoryPage />);
    expect(await screen.findByText('Mã đơn: #ORD-100001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sẵn sàng nhận/i }));
    expect(screen.queryByText('Mã đơn: #ORD-100001')).not.toBeInTheDocument();
    expect(screen.getByText('Mã đơn: #ORD-100002')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tất cả/i }));
    expect(screen.getByText('Mã đơn: #ORD-100001')).toBeInTheDocument();
    expect(screen.getByText('Mã đơn: #ORD-100002')).toBeInTheDocument();
  });

  it('cho phép khách hàng hủy đơn PAID khi xác nhận confirm và gọi API /orders/:id/cancel', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-customer-token',
      user: {
        id: 'user-1',
        email: 'quang@brewlite.com',
        fullName: 'Phan Vũ Việt Quang',
        role: 'CUSTOMER',
        loyaltyPoints: 100,
      },
    });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/orders/me')) {
        return Promise.resolve({ ok: true, json: async () => [sampleOrders[0]] });
      }
      if (url.endsWith('/orders/ord-1/cancel')) {
        return Promise.resolve({ ok: true, json: async () => ({ ...sampleOrders[0], status: 'CANCELLED' }) });
      }
      if (url.endsWith('/auth/me')) {
        return Promise.resolve({ ok: true, json: async () => ({ loyaltyPoints: 90 }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));

    render(<OrderHistoryPage />);
    const cancelBtn = await screen.findByRole('button', { name: 'Hủy đơn' });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/orders\/ord-1\/cancel$/),
        expect.objectContaining({ method: 'PATCH' }),
      );
    });
    expect(await screen.findByText('✓ Đã hủy đơn hàng và hoàn lại tồn kho!')).toBeInTheDocument();
  });

  it('cho phép khách hàng xác nhận đã nhận đơn READY chuyển sang COMPLETED', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-customer-token',
      user: {
        id: 'user-1',
        email: 'quang@brewlite.com',
        fullName: 'Phan Vũ Việt Quang',
        role: 'CUSTOMER',
        loyaltyPoints: 100,
      },
    });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/orders/me')) {
        return Promise.resolve({ ok: true, json: async () => [sampleOrders[1]] });
      }
      if (url.endsWith('/orders/ord-2/status')) {
        return Promise.resolve({ ok: true, json: async () => ({ ...sampleOrders[1], status: 'COMPLETED' }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<OrderHistoryPage />);
    const completeBtn = await screen.findByRole('button', { name: 'Xác nhận đã nhận đơn' });
    await user.click(completeBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/orders\/ord-2\/status$/),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'COMPLETED' }),
        }),
      );
    });
  });

  it('hiển thị giao diện Barista và cho phép chuyển trạng thái PAID -> PREPARING và PREPARING -> READY', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      isLoggedIn: true,
      accessToken: 'jwt-barista-token',
      user: {
        id: 'staff-1',
        email: 'barista@brewlite.com',
        fullName: 'Barista Quầy',
        role: 'BARISTA',
        loyaltyPoints: 0,
      },
    });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/orders/me')) {
        return Promise.resolve({ ok: true, json: async () => [sampleOrders[0], sampleOrders[2]] });
      }
      if (url.includes('/status')) {
        return Promise.resolve({ ok: true, json: async () => ({ status: 'PREPARING' }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<OrderHistoryPage />);

    expect(await screen.findByText('Bảng pha chế quầy (Barista)')).toBeInTheDocument();
    expect(screen.getByText('Nhân viên quầy')).toBeInTheDocument();
    expect(screen.getByText('SĐT: 0901234567')).toBeInTheDocument();

    const startPrepBtn = screen.getByRole('button', { name: 'Xác nhận đơn (Bắt đầu pha chế)' });
    await user.click(startPrepBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/orders\/ord-1\/status$/),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'PREPARING' }),
        }),
      );
    });

    const markReadyBtn = screen.getByRole('button', { name: 'Hoàn thành đơn (Sẵn sàng nhận)' });
    await user.click(markReadyBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/orders\/ord-3\/status$/),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'READY' }),
        }),
      );
    });
  });
});
