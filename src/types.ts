export interface PurchaseItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
}

export interface Purchase {
  id: string;
  date: string;
  category: string;
  detail: string;
  supplier: string;
  total: number;
  ticketImage?: string; // base64 or object URL
  items?: PurchaseItem[];
}

export interface Sale {
  id: string;
  date: string;
  channel: 'Restaurante' | 'Para Llevar' | 'Plataformas (Rappi/Didi)' | 'Eventos';
  notes: string;
  amount: number;
}

export interface Merma {
  id: string;
  date: string;
  category: string;
  description: string;
  value: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitCost: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}
