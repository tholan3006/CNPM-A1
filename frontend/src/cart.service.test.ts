import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from './cartStore';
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

describe('CartService Unit Test - Task 5 (Giỏ hàng Zustand)', () => {
  beforeEach(() => {
    useAppStore.getState().logout();
    useAppStore.getState().setAuth(MOCK_USER, 'mock-jwt-token');
  });

  it('1. addItem: thêm món mới vào giỏ hàng khi đã đăng nhập', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);
    const { items } = useAppStore.getState();

    expect(items).toHaveLength(1);
    expect(items[0].name).toBe('Cà phê sữa');
    expect(items[0].quantity).toBe(2);
    expect(items[0].totalPrice).toBe(90000);
  });

  it('2. addItem: chặn thêm món khi người dùng chưa đăng nhập', () => {
    useAppStore.getState().logout();
    useAppStore.getState().addItem(SAMPLE_ITEM_M);

    expect(useAppStore.getState().items).toHaveLength(0);
  });

  it('3. addItem: tự động gộp số lượng và cộng dồn tiền khi trùng Món + Size + Topping', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M); // SL: 2, Tiền: 90.000
    useAppStore.getState().addItem({
      ...SAMPLE_ITEM_M,
      quantity: 1,
      totalPrice: 45000,
    });

    const { items } = useAppStore.getState();
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(3);
    expect(items[0].totalPrice).toBe(135000);
  });

  it('4. addItem: tách thành dòng riêng nếu khác Size hoặc khác Topping', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);
    useAppStore.getState().addItem({
      ...SAMPLE_ITEM_M,
      size: 'L',
      sizePriceOffset: 10000,
      unitPrice: 50000,
      totalPrice: 50000,
      quantity: 1,
    });

    expect(useAppStore.getState().items).toHaveLength(2);
  });

  it('5. increaseQuantity & decreaseQuantity: tăng và giảm số lượng món, cập nhật lại thành tiền', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M); // SL = 2
    const cartItemId = useAppStore.getState().items[0].cartItemId;

    useAppStore.getState().increaseQuantity(cartItemId); // 2 -> 3
    expect(useAppStore.getState().items[0].quantity).toBe(3);
    expect(useAppStore.getState().items[0].totalPrice).toBe(135000);

    useAppStore.getState().decreaseQuantity(cartItemId); // 3 -> 2
    expect(useAppStore.getState().items[0].quantity).toBe(2);
    expect(useAppStore.getState().items[0].totalPrice).toBe(90000);
  });

  it('6. updateQuantity & decreaseQuantity: tự động xóa món khi số lượng giảm về 0', () => {
    useAppStore.getState().addItem({ ...SAMPLE_ITEM_M, quantity: 1, totalPrice: 45000 });
    const cartItemId = useAppStore.getState().items[0].cartItemId;

    useAppStore.getState().decreaseQuantity(cartItemId); // 1 -> 0
    expect(useAppStore.getState().items).toHaveLength(0);
  });

  it('7. removeItem & clearCart: xóa 1 món hoặc xóa sạch toàn bộ giỏ hàng', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M);
    useAppStore.getState().addItem({ ...SAMPLE_ITEM_M, productId: 'prod-2', name: 'Americano' });
    expect(useAppStore.getState().items).toHaveLength(2);

    const firstId = useAppStore.getState().items[0].cartItemId;
    useAppStore.getState().removeItem(firstId);
    expect(useAppStore.getState().items).toHaveLength(1);

    useAppStore.getState().clearCart();
    expect(useAppStore.getState().items).toHaveLength(0);
  });

  it('8. getTotalItems & getTotalAmount: tính đúng tổng số ly và tổng tiền toàn giỏ hàng', () => {
    useAppStore.getState().addItem(SAMPLE_ITEM_M); // 2 ly = 90.000
    useAppStore.getState().addItem({
      ...SAMPLE_ITEM_M,
      productId: 'prod-2',
      name: 'Americano',
      quantity: 1,
      unitPrice: 40000,
      totalPrice: 40000,
    });

    expect(useAppStore.getState().getTotalItems()).toBe(3);
    expect(useAppStore.getState().getTotalAmount()).toBe(130000);
  });
});
