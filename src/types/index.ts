export interface ProductVariant {
  id: string;
  product_id: string;
  color: string;
  color_hex: string | null;
  size: string;
  stock: number;
  price_delta: number;
  sort_order: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  price: number;
  discount_percent: number;
  discount_price: number | null;
  images: string[];
  tags: string[];
  stock: number;
  is_active: boolean;
  texture_url: string | null;
  created_at: string;
  product_variants?: ProductVariant[];
}

export interface HomeVideo {
  id: string;
  title: string;
  video_url: string;
  poster_url: string | null;
  sort_order: number;
}

export const ORDER_STATUSES = ['pending', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderItem { id: string; title: string; variant_label: string | null; unit_price: number; qty: number }

export interface Order {
  id: string;
  tracking_code: string;
  customer_name: string;
  phone: string;
  address: string;
  city: string;
  notes: string | null;
  total: number;
  status: OrderStatus;
  created_at: string;
  order_items: OrderItem[];
}

export interface CheckoutForm { name: string; phone: string; address: string; city: string; notes: string }
