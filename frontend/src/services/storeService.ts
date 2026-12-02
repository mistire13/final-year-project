import { apiClient } from '../api/client';
import { Product, StoreOrder } from '../types';

export const storeService = {
  async getProducts(): Promise<Product[]> {
    const response = await apiClient.get<Product[]>('/store/products');
    return response.data;
  },

  async createOrder(items: { product_id: number; quantity: number }[]): Promise<StoreOrder> {
    const response = await apiClient.post<StoreOrder>('/store/orders', { items });
    return response.data;
  },

  async checkout(orderId: number, paymentMethod: string): Promise<{ success: boolean; tx_ref: string }> {
    const response = await apiClient.post<{ success: boolean; tx_ref: string }>('/payments/checkout', {
      order_id: orderId,
      payment_method: paymentMethod,
    });
    return response.data;
  },
};
