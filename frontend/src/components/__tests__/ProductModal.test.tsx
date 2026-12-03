import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ProductModal,
  DEFAULT_TOPPINGS,
  PRODUCT_TOPPING_MAP,
  SIZE_PRICE_OFFSET,
} from '@/components/ProductModal';
import { Product, Topping } from '@/types';

const sampleCoffeeProduct: Product = {
  id: '79547677-67f7-4d76-a1d7-672c4ffe01b6',
  name: 'Cà phê sữa',
  category: 'Cà phê truyền thống',
  description: 'Cà phê Robusta truyền thống kết hợp sữa đặc ngọt béo đậm đà.',
  price: 35000,
  imageUrl: '/images/ca-phe-sua.jpg',
  stock: 5,
};

const sampleTeaProduct: Product = {
  id: 'eef59179-2894-444f-b918-3914f1c6feb1',
  name: 'Trà đào',
  category: 'Trà hoa quả',
  description: 'Trà đào thanh mát kết hợp miếng đào tươi giòn.',
  price: 39000,
  imageUrl: '/images/tra-dao.jpg',
  stock: 10,
};

const sampleUnmappedProduct: Product = {
  id: 'custom-product-1',
  name: 'Sinh tố bơ sáp',
  category: 'Sinh tố',
  price: 50000,
  imageUrl: '/images/avo.jpg',
  stock: 8,
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}₫`;

describe('ProductModal (Task 4 - Chi tiết sản phẩm, Size, Topping & Tính giá)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // Mặc định mock fetch toppings trả về lỗi để test dùng DEFAULT_TOPPINGS ổn định
    vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'));
  });

  describe('Hiển thị ban đầu & Trạng thái null', () => {
    it('không render gì khi product là null', () => {
      const { container } = render(
        <ProductModal product={null} onClose={vi.fn()} onAddToCart={vi.fn()} />
      );
      expect(container.firstChild).toBeNull();
    });

    it('hiển thị đúng thông tin sản phẩm, mặc định Size M, số lượng 1 và tổng giá chính xác', async () => {
      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );

      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      expect(screen.getAllByText('Cà phê sữa').length).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText(sampleCoffeeProduct.description!)
      ).toBeInTheDocument();
      expect(screen.getByText(`Giá gốc: ${formatVnd(35000)}`)).toBeInTheDocument();

      // Mặc định Size M (+5.000₫) -> 35.000 + 5.000 = 40.000₫
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      ).toBeInTheDocument();
    });

    it('hiển thị mô tả mặc định khi product không có description', async () => {
      render(
        <ProductModal
          product={sampleUnmappedProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );

      await waitFor(() => expect(global.fetch).toHaveBeenCalled());
      expect(screen.getByText('Pha chế tươi mới chuẩn vị.')).toBeInTheDocument();
    });
  });

  describe('Tải danh sách Topping từ API & Fallback', () => {
    it('cập nhật danh sách topping khi API GET /products/toppings trả về thành công', async () => {
      const apiToppings: Topping[] = [
        { id: 't-api-1', name: 'Thạch cà phê', price: 9000 },
        { id: 't-api-2', name: 'Sữa đặc thêm', price: 4000 },
      ];

      vi.spyOn(global, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: async () => apiToppings,
      } as Response);

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText(`+${formatVnd(9000)}`)).toBeInTheDocument();
      });
      expect(screen.getByText(`+${formatVnd(4000)}`)).toBeInTheDocument();
      // Topping không có trong API response không còn hiển thị
      expect(screen.queryByText('Shot Espresso')).not.toBeInTheDocument();
    });

    it('giữ nguyên DEFAULT_TOPPINGS khi API trả về HTTP lỗi hoặc mảng rỗng', async () => {
      vi.spyOn(global, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      } as Response);

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );

      await waitFor(() => expect(global.fetch).toHaveBeenCalled());
      expect(screen.getByText('Thạch cà phê')).toBeInTheDocument();
      expect(screen.getByText('Shot Espresso')).toBeInTheDocument();
    });
  });

  describe('Lọc danh sách Topping phù hợp theo từng món (PRODUCT_TOPPING_MAP)', () => {
    it('chỉ hiển thị các topping dành riêng cho "Cà phê sữa"', async () => {
      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      const expectedNames = PRODUCT_TOPPING_MAP['Cà phê sữa'];
      for (const name of expectedNames) {
        expect(screen.getByText(name)).toBeInTheDocument();
      }

      // Các topping thuộc món khác không được hiển thị
      expect(screen.queryByText('Đào miếng')).not.toBeInTheDocument();
      expect(screen.queryByText('Đậu đỏ bùi ngọt')).not.toBeInTheDocument();
    });

    it('chỉ hiển thị các topping dành riêng cho "Trà đào"', async () => {
      render(
        <ProductModal
          product={sampleTeaProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      const expectedNames = PRODUCT_TOPPING_MAP['Trà đào'];
      for (const name of expectedNames) {
        expect(screen.getByText(name)).toBeInTheDocument();
      }
      expect(screen.queryByText('Shot Espresso')).not.toBeInTheDocument();
    });

    it('hiển thị toàn bộ DEFAULT_TOPPINGS nếu món chưa có cấu hình trong PRODUCT_TOPPING_MAP', async () => {
      render(
        <ProductModal
          product={sampleUnmappedProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      for (const topping of DEFAULT_TOPPINGS) {
        expect(screen.getByText(topping.name)).toBeInTheDocument();
      }
    });
  });

  describe('Chọn Size, Toggle Topping & Tính giá thời gian thực', () => {
    it('tính lại tổng tiền chính xác khi chuyển qua lại giữa Size S, M, L', async () => {
      const user = userEvent.setup();
      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      // Size M mặc định: 35.000 + 5.000 = 40.000
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      ).toBeInTheDocument();

      // Chọn Size S: 35.000 + 0 = 35.000
      await user.click(screen.getByRole('button', { name: /Size S/i }));
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(35000)})` })
      ).toBeInTheDocument();

      // Chọn Size L: 35.000 + 10.000 = 45.000
      await user.click(screen.getByRole('button', { name: /Size L/i }));
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(45000)})` })
      ).toBeInTheDocument();
    });

    it('chọn nhiều topping sẽ cộng dồn giá, bấm lại sẽ bỏ chọn và trừ lại đúng giá (toggleTopping)', async () => {
      const user = userEvent.setup();
      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      // Mặc định Size M: 40.000
      // Chọn 'Thạch cà phê' (+6.000) -> 46.000
      await user.click(screen.getByText('Thạch cà phê'));
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(46000)})` })
      ).toBeInTheDocument();

      // Chọn thêm 'Shot Espresso' (+10.000) -> 56.000
      await user.click(screen.getByText('Shot Espresso'));
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(56000)})` })
      ).toBeInTheDocument();

      // Bấm lại 'Thạch cà phê' để bỏ chọn -> còn 40.000 + 10.000 = 50.000
      await user.click(screen.getByText('Thạch cà phê'));
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(50000)})` })
      ).toBeInTheDocument();
    });

    it('tăng/giảm số lượng nhân đúng với đơn giá và cảnh báo + khóa nút khi vượt tồn kho', async () => {
      const user = userEvent.setup();
      const limitedProduct: Product = { ...sampleCoffeeProduct, stock: 2 };

      render(
        <ProductModal
          product={limitedProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      const minusBtn = screen.getByRole('button', { name: '-' });
      const plusBtn = screen.getByRole('button', { name: '+' });
      const qtyInput = screen.getByRole('spinbutton');

      // Không giảm dưới 1
      await user.click(minusBtn);
      expect(qtyInput).toHaveValue(1);
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      ).toBeInTheDocument();

      // Tăng lên 2 (= stock) -> 80.000₫ và báo đạt tối đa tồn kho
      await user.click(plusBtn);
      expect(qtyInput).toHaveValue(2);
      expect(screen.getByText('● Đạt tối đa tồn kho (2)')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(80000)})` })
      ).toBeEnabled();

      // Tăng lên 3 (> stock = 2) -> báo không đủ hàng và khóa cả 2 nút đặt món
      await user.click(plusBtn);
      expect(qtyInput).toHaveValue(3);
      expect(screen.getByText('● Không đủ hàng (kho còn 2)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Không đủ hàng' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Hết hàng' })).toBeDisabled();

      // Giảm về 1 -> hợp lệ trở lại
      await user.click(minusBtn);
      await user.click(minusBtn);
      expect(qtyInput).toHaveValue(1);
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      ).toBeEnabled();
    });

    it('reset Size về M, xóa Topping đã chọn và đặt lại số lượng = 1 khi đổi sang sản phẩm khác', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(screen.getByRole('button', { name: /Size L/i }));
      await user.click(screen.getByText('Thạch cà phê'));
      await user.click(screen.getByRole('button', { name: '+' }));

      // 35.000 + 10.000 + 6.000 = 51.000 * 2 = 102.000
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(102000)})` })
      ).toBeInTheDocument();

      // Đổi sang Trà đào (39.000 + Size M 5.000 = 44.000, qty = 1)
      rerender(
        <ProductModal
          product={sampleTeaProduct}
          onClose={vi.fn()}
          onAddToCart={vi.fn()}
        />
      );

      expect(screen.getByRole('spinbutton')).toHaveValue(1);
      expect(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(44000)})` })
      ).toBeInTheDocument();
    });
  });

  describe('Xác nhận Thêm vào giỏ hàng, Mua ngay & Kiểm tra đăng nhập', () => {
    it('gọi onAddToCart với payload đầy đủ và đóng modal khi bấm "Thêm sản phẩm"', async () => {
      const user = userEvent.setup();
      const onAddToCart = vi.fn();
      const onClose = vi.fn();

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={onClose}
          onAddToCart={onAddToCart}
          isLoggedIn={true}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(screen.getByRole('button', { name: /Size L/i }));
      await user.click(screen.getByText('Thạch cà phê')); // +6.000
      await user.click(screen.getByText('Sữa đặc thêm')); // +5.000
      await user.click(screen.getByRole('button', { name: '+' })); // qty = 2

      await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));

      // unitPrice = 35000 + 10000 + 6000 + 5000 = 56000; totalPrice = 112000
      expect(onAddToCart).toHaveBeenCalledTimes(1);
      expect(onAddToCart).toHaveBeenCalledWith({
        productId: sampleCoffeeProduct.id,
        name: 'Cà phê sữa',
        imageUrl: sampleCoffeeProduct.imageUrl,
        size: 'L',
        sizePriceOffset: SIZE_PRICE_OFFSET.L,
        selectedToppings: [
          expect.objectContaining({ name: 'Thạch cà phê', price: 6000 }),
          expect.objectContaining({ name: 'Sữa đặc thêm', price: 5000 }),
        ],
        quantity: 2,
        unitPrice: 56000,
        totalPrice: 112000,
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('gọi onBuyNow với payload chuẩn khi bấm "Mua ngay"', async () => {
      const user = userEvent.setup();
      const onBuyNow = vi.fn();
      const onAddToCart = vi.fn();

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={onAddToCart}
          onBuyNow={onBuyNow}
          isLoggedIn={true}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(screen.getByRole('button', { name: /Size S/i }));
      await user.click(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(35000)})` })
      );

      expect(onBuyNow).toHaveBeenCalledTimes(1);
      expect(onBuyNow).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: sampleCoffeeProduct.id,
          size: 'S',
          sizePriceOffset: 0,
          quantity: 1,
          unitPrice: 35000,
          totalPrice: 35000,
        })
      );
      expect(onAddToCart).not.toHaveBeenCalled();
    });

    it('fallback gọi onAddToCart và onClose khi bấm "Mua ngay" nhưng không truyền onBuyNow', async () => {
      const user = userEvent.setup();
      const onAddToCart = vi.fn();
      const onClose = vi.fn();

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={onClose}
          onAddToCart={onAddToCart}
          isLoggedIn={true}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      );

      expect(onAddToCart).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('chặn Thêm sản phẩm & Mua ngay khi chưa đăng nhập (isLoggedIn = false) và gọi onRequireLogin', async () => {
      const user = userEvent.setup();
      const onAddToCart = vi.fn();
      const onBuyNow = vi.fn();
      const onRequireLogin = vi.fn();

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={vi.fn()}
          onAddToCart={onAddToCart}
          onBuyNow={onBuyNow}
          isLoggedIn={false}
          onRequireLogin={onRequireLogin}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));
      await user.click(
        screen.getByRole('button', { name: `Mua ngay (${formatVnd(40000)})` })
      );

      expect(onRequireLogin).toHaveBeenCalledTimes(2);
      expect(onAddToCart).not.toHaveBeenCalled();
      expect(onBuyNow).not.toHaveBeenCalled();
    });
  });

  describe('Đóng Modal (Nút đóng, Backdrop, Phím Escape)', () => {
    it('đóng modal khi bấm nút Quay lại hoặc nút Đóng', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={onClose}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      await user.click(screen.getByTitle('Quay lại'));
      await user.click(screen.getByTitle('Đóng'));
      expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('đóng modal khi click vào backdrop bên ngoài, nhưng không đóng khi click vào nội dung modal', async () => {
      const onClose = vi.fn();
      const { container } = render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={onClose}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      // Click bên trong nội dung -> stopPropagation -> không gọi onClose
      fireEvent.click(screen.getByText('1. Kích cỡ (Size)'));
      expect(onClose).not.toHaveBeenCalled();

      // Click vào backdrop ngoài cùng -> gọi onClose
      fireEvent.click(container.firstChild as HTMLElement);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('đóng modal khi nhấn phím Escape', async () => {
      const onClose = vi.fn();
      render(
        <ProductModal
          product={sampleCoffeeProduct}
          onClose={onClose}
          onAddToCart={vi.fn()}
        />
      );
      await waitFor(() => expect(global.fetch).toHaveBeenCalled());

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
