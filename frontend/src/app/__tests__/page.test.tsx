import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MenuPage from '@/app/page';
import { useAppStore } from '@/cartStore';
import { Product, SelectedProductPayload } from '@/types';

// Mock các thành phần không thuộc Task 3 & Task 4 để cô lập unit test cho MenuPage + ProductModal
vi.mock('@/components/Navbar', () => ({
  Navbar: ({ onOpenCart }: { onOpenCart?: () => void }) => (
    <nav data-testid="mock-navbar">
      <button type="button" onClick={onOpenCart}>
        Mở giỏ
      </button>
    </nav>
  ),
}));

vi.mock('@/components/CartDrawer', () => ({
  CartDrawer: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="mock-cart-drawer">CartDrawer</div> : null,
}));

vi.mock('@/components/CheckoutModal', () => ({
  CheckoutModal: ({
    isOpen,
    directItem,
  }: {
    isOpen: boolean;
    directItem: SelectedProductPayload | null;
  }) =>
    isOpen ? (
      <div data-testid="mock-checkout-modal">
        Checkout: {directItem ? directItem.name : 'Cart'}
      </div>
    ) : null,
}));

vi.mock('@/components/OrderSuccessModal', () => ({
  OrderSuccessModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="mock-order-success-modal">Success</div> : null,
}));

vi.mock('@/components/AuthModal', () => ({
  AuthModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="mock-auth-modal">AuthModal</div> : null,
}));

const mockProducts: Product[] = [
  {
    id: 'prod-1',
    name: 'Cà phê sữa',
    category: 'Cà phê truyền thống',
    description: 'Cà phê Robusta đậm đà kết hợp sữa đặc.',
    price: 35000,
    imageUrl: '/images/ca-phe-sua.jpg',
    stock: 20,
  },
  {
    id: 'prod-2',
    name: 'Americano',
    category: 'Cà phê Espresso',
    description: 'Espresso pha loãng thanh nhẹ.',
    price: 40000,
    imageUrl: '/images/americano.jpg',
    stock: 15,
  },
  {
    id: 'prod-3',
    name: 'Cappuccino',
    category: 'Cà phê Espresso',
    description: 'Espresso Ý với lớp bọt sữa mịn màng.',
    price: 45000,
    imageUrl: '/images/cappuccino.jpg',
    stock: 0, // Hết hàng
  },
  {
    id: 'prod-4',
    name: 'Trà đào',
    category: 'Trà hoa quả',
    description: 'Trà đào thanh mát cùng đào miếng giòn ngọt.',
    price: 39000,
    imageUrl: '/images/tra-dao.jpg',
    stock: 30,
  },
  {
    id: 'prod-5',
    name: 'Cold Brew',
    category: 'Cold Brew',
    description: 'Cà phê ủ lạnh 16 tiếng êm dịu.',
    price: 45000,
    imageUrl: '/images/cold-brew.jpg',
    stock: 12,
  },
  {
    id: 'prod-6',
    name: 'Matcha Latte',
    category: 'Trà & Matcha',
    description: 'Trà xanh Uji Nhật Bản hòa quyện sữa tươi.',
    price: 48000,
    imageUrl: '/images/matcha-latte.jpg',
    stock: 10,
  },
];

const mockFetchProductsSuccess = (data: Product[] = mockProducts) => {
  return vi.spyOn(global, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/products/toppings')) {
      return {
        ok: true,
        json: async () => [],
      } as Response;
    }
    return {
      ok: true,
      json: async () => data,
    } as Response;
  });
};

describe('MenuPage (Task 3 - Trang chủ Menu, Lọc danh mục, Tìm kiếm & Mở chi tiết món)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({
      user: null,
      accessToken: null,
      isLoggedIn: false,
      items: [],
      lastOrder: null,
    });
  });

  describe('Trạng thái Loading, Fetch API & Fallback', () => {
    it('hiển thị Loading Skeleton trong khi đang tải danh sách sản phẩm', async () => {
      let resolveFetch: (val: Response) => void = () => {};
      const pendingPromise = new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
      vi.spyOn(global, 'fetch').mockReturnValueOnce(pendingPromise);

      const { container } = render(<MenuPage />);

      // Khi đang loading: có skeleton animate-pulse và chưa hiển thị badge đếm số món
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
      expect(screen.queryByText(/món$/)).not.toBeInTheDocument();

      // Hoàn tất fetch để tránh leak promise
      resolveFetch({
        ok: true,
        json: async () => mockProducts,
      } as Response);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });
    });

    it('tải thành công sản phẩm từ API, hiển thị đủ món và tạo đúng các nút bộ lọc danh mục duy nhất', async () => {
      mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });

      // Các món được hiển thị đầy đủ
      for (const p of mockProducts) {
        expect(screen.getByRole('heading', { name: p.name })).toBeInTheDocument();
      }

      // Kiểm tra các danh mục duy nhất
      const expectedCategories = [
        'Tất cả',
        'Cà phê truyền thống',
        'Cà phê Espresso',
        'Trà hoa quả',
        'Cold Brew',
        'Trà & Matcha',
      ];
      for (const cat of expectedCategories) {
        expect(screen.getByRole('button', { name: cat })).toBeInTheDocument();
      }
    });

    it('tự động dùng FALLBACK_PRODUCTS khi API backend lỗi hoặc chưa bật', async () => {
      vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Connection refused'));
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });
      expect(screen.getByText('Cà phê sữa')).toBeInTheDocument();
      expect(screen.getByText('Matcha Latte')).toBeInTheDocument();
    });
  });

  describe('Bộ lọc danh mục & Tìm kiếm sản phẩm', () => {
    it('lọc đúng danh sách món khi bấm các nút danh mục', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });

      // Chọn danh mục "Cà phê Espresso" (gồm Americano & Cappuccino)
      await user.click(screen.getByRole('button', { name: 'Cà phê Espresso' }));
      expect(screen.getByText('2 món')).toBeInTheDocument();
      expect(screen.getByText('Americano')).toBeInTheDocument();
      expect(screen.getByText('Cappuccino')).toBeInTheDocument();
      expect(screen.queryByText('Trà đào')).not.toBeInTheDocument();

      // Quay lại "Tất cả"
      await user.click(screen.getByRole('button', { name: 'Tất cả' }));
      expect(screen.getByText('6 món')).toBeInTheDocument();
    });

    it('tìm kiếm theo tên món (không phân biệt hoa/thường) và theo mô tả (description)', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Tìm kiếm cà phê, trà...');

      // Tìm theo tên viết thường
      await user.type(searchInput, 'matcha');
      expect(screen.getByText('1 món')).toBeInTheDocument();
      expect(screen.getByText('Matcha Latte')).toBeInTheDocument();
      expect(screen.queryByText('Cà phê sữa')).not.toBeInTheDocument();

      // Bấm nút xóa tìm kiếm (✕)
      await user.click(screen.getByRole('button', { name: '✕' }));
      expect(screen.getByText('6 món')).toBeInTheDocument();

      // Tìm theo từ khóa nằm trong description ("16 tiếng" -> Cold Brew)
      await user.type(searchInput, '16 tiếng');
      expect(screen.getByText('1 món')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Cold Brew' })).toBeInTheDocument();
    });

    it('kết hợp lọc theo danh mục và tìm kiếm đồng thời', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: 'Cà phê Espresso' }));
      await user.type(screen.getByPlaceholderText('Tìm kiếm cà phê, trà...'), 'ame');

      expect(screen.getByText('1 món')).toBeInTheDocument();
      expect(screen.getByText('Americano')).toBeInTheDocument();
      expect(screen.queryByText('Cappuccino')).not.toBeInTheDocument();
    });

    it('hiển thị Empty State khi không tìm thấy món và cho phép bấm "Tải lại"', async () => {
      const user = userEvent.setup();
      const fetchSpy = mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('6 món')).toBeInTheDocument();
      });

      await user.type(
        screen.getByPlaceholderText('Tìm kiếm cà phê, trà...'),
        'Món không tồn tại'
      );

      expect(screen.getByText('0 món')).toBeInTheDocument();
      expect(screen.getByText('Không tìm thấy món phù hợp')).toBeInTheDocument();

      const reloadBtn = screen.getByRole('button', { name: 'Tải lại' });
      await user.click(reloadBtn);

      await waitFor(() => {
        const productFetchCalls = fetchSpy.mock.calls.filter(
          ([input]) => !String(input).includes('/products/toppings')
        );
        expect(productFetchCalls).toHaveLength(2);
      });
    });
  });

  describe('Trạng thái Hết hàng, Phân quyền & Tương tác chọn món', () => {
    it('hiển thị nhãn "Hết hàng", disable nút "Chọn +" và không phản hồi khi bấm vào món hết hàng', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      useAppStore.setState({
        isLoggedIn: true,
        user: {
          id: 'u-1',
          email: 'customer@brewlite.com',
          fullName: 'Khách hàng',
          role: 'CUSTOMER',
          loyaltyPoints: 0,
        },
      });

      render(<MenuPage />);
      await waitFor(() => {
        expect(screen.getByText('Cappuccino')).toBeInTheDocument();
      });

      expect(screen.getByText('Hết hàng')).toBeInTheDocument();

      // Tìm thẻ Cappuccino (stock = 0) -> nút Chọn + phải bị disabled
      const cappuccinoCard = screen.getByText('Cappuccino').closest('.group') as HTMLElement;
      const selectBtn = within(cappuccinoCard).getByRole('button', { name: 'Chọn +' });
      expect(selectBtn).toBeDisabled();

      // Click trực tiếp vào thẻ hết hàng cũng không mở ProductModal
      await user.click(cappuccinoCard);
      expect(screen.queryByText('1. Kích cỡ (Size)')).not.toBeInTheDocument();
    });

    it('yêu cầu đăng nhập và mở AuthModal nếu khách chưa đăng nhập khi chọn món', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      render(<MenuPage />);

      await waitFor(() => {
        expect(screen.getByText('Cà phê sữa')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Cà phê sữa'));

      expect(
        screen.getByText('Vui lòng đăng nhập tài khoản trước khi thêm món!')
      ).toBeInTheDocument();
      expect(screen.getByTestId('mock-auth-modal')).toBeInTheDocument();
      expect(screen.queryByText('1. Kích cỡ (Size)')).not.toBeInTheDocument();
    });

    it('hiển thị banner Barista và chặn tài khoản BARISTA đặt món khi bấm vào sản phẩm', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      useAppStore.setState({
        isLoggedIn: true,
        user: {
          id: 'barista-1',
          email: 'barista@brewlite.com',
          fullName: 'Nhân viên A',
          role: 'BARISTA',
          loyaltyPoints: 0,
        },
      });

      render(<MenuPage />);
      await waitFor(() => {
        expect(screen.getByText('Cà phê sữa')).toBeInTheDocument();
      });

      expect(screen.getByText(/Nhân viên Barista \(Nhân viên A\)/)).toBeInTheDocument();

      await user.click(screen.getByText('Cà phê sữa'));
      expect(
        screen.getByText(
          'Tài khoản nhân viên chỉ dùng để quản lý đơn hàng quầy, không thể đặt món!'
        )
      ).toBeInTheDocument();
      expect(screen.queryByText('1. Kích cỡ (Size)')).not.toBeInTheDocument();
    });
  });

  describe('Luồng tích hợp Menu -> ProductModal -> Giỏ hàng / Mua ngay', () => {
    it('mở ProductModal khi CUSTOMER chọn món, chọn Size L + Topping và thêm vào giỏ hàng thành công', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      useAppStore.setState({
        isLoggedIn: true,
        accessToken: 'fake-token',
        user: {
          id: 'cust-1',
          email: 'customer@brewlite.com',
          fullName: 'Khách hàng',
          role: 'CUSTOMER',
          loyaltyPoints: 100,
        },
      });

      render(<MenuPage />);
      await waitFor(() => {
        expect(screen.getByText('Cà phê sữa')).toBeInTheDocument();
      });

      // Bấm nút "Chọn +" trên thẻ Cà phê sữa
      const coffeeCard = screen.getByText('Cà phê sữa').closest('.group') as HTMLElement;
      await user.click(within(coffeeCard).getByRole('button', { name: 'Chọn +' }));

      // Modal chi tiết món mở ra
      expect(screen.getByText('1. Kích cỡ (Size)')).toBeInTheDocument();

      // Chọn Size L và Topping Thạch cà phê
      await user.click(screen.getByRole('button', { name: /Size L/i }));
      await user.click(screen.getByText('Thạch cà phê'));
      await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));

      // Modal đóng, hiện toast xác nhận và giỏ hàng Zustand được cập nhật
      expect(screen.queryByText('1. Kích cỡ (Size)')).not.toBeInTheDocument();
      expect(
        screen.getByText('Đã thêm 1x Cà phê sữa (L) vào giỏ hàng')
      ).toBeInTheDocument();

      const cartItems = useAppStore.getState().items;
      expect(cartItems).toHaveLength(1);
      expect(cartItems[0]).toMatchObject({
        productId: 'prod-1',
        name: 'Cà phê sữa',
        size: 'L',
        quantity: 1,
        unitPrice: 51000, // 35000 + 10000 + 6000
        totalPrice: 51000,
      });
    });

    it('mở CheckoutModal với món trực tiếp khi bấm "Mua ngay" từ ProductModal', async () => {
      const user = userEvent.setup();
      mockFetchProductsSuccess();
      useAppStore.setState({
        isLoggedIn: true,
        accessToken: 'fake-token',
        user: {
          id: 'cust-1',
          email: 'customer@brewlite.com',
          fullName: 'Khách hàng',
          role: 'CUSTOMER',
          loyaltyPoints: 100,
        },
      });

      render(<MenuPage />);
      await waitFor(() => {
        expect(screen.getByText('Trà đào')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Trà đào'));
      await user.click(screen.getByRole('button', { name: /Mua ngay/i }));

      expect(screen.getByTestId('mock-checkout-modal')).toHaveTextContent(
        'Checkout: Trà đào'
      );
      // Mua ngay không thêm vào giỏ hàng chung
      expect(useAppStore.getState().items).toHaveLength(0);
    });
  });
});
