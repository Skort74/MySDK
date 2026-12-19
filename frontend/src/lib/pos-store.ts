export type DishCategory = "Plates" | "Small Bites" | "Drinks";

export interface PosDish {
  id: string;
  name: string;
  category: DishCategory;
  price: number;
  photo: string;
  description: string;
  soldOut: boolean;
  stockNote: string;
}

export interface TicketItem {
  dishId: string;
  name: string;
  price: number;
  qty: number;
}

export interface PosTicket {
  id: string;
  number: string;
  tableLabel: string;
  items: TicketItem[];
  subtotal: number;
  happyHourApplied: boolean;
  discount: number;
  total: number;
  paymentMethod: "Cash" | "Card" | "QRIS";
  amountTendered: number;
  change: number;
  status: "open" | "preparing" | "ready" | "served";
  note: string;
  createdAt: string;
}

export interface PosReservation {
  id: string;
  guestName: string;
  partySize: number;
  time: string;
  phone: string;
  type: "reservation" | "waitlist";
  status: "booked" | "waiting" | "seated" | "cancelled";
  note: string;
}

export interface PosState {
  dishes: PosDish[];
  tickets: PosTicket[];
  reservations: PosReservation[];
  happyHourPercent: number;
  nextTicketSeq: number;
}

export const POS_STORAGE_KEY = "mysdk-pos-state-v1";

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export const INITIAL_POS_STATE: PosState = {
  happyHourPercent: 20,
  nextTicketSeq: 103,
  dishes: [
    {
      id: "nasi-goreng",
      name: "Nasi Goreng Kampung",
      category: "Plates",
      price: 38000,
      photo: "/pos/nasi-goreng.jpg",
      description: "Smoky fried rice, crispy egg, prawn crackers",
      soldOut: false,
      stockNote: "18 portions left",
    },
    {
      id: "ayam-geprek",
      name: "Ayam Geprek Sambal",
      category: "Plates",
      price: 42000,
      photo: "/pos/ayam-geprek.jpg",
      description: "Golden crushed chicken, chili garlic sambal, rice",
      soldOut: false,
      stockNote: "12 portions left",
    },
    {
      id: "mie-goreng",
      name: "Mie Goreng Tek-Tek",
      category: "Plates",
      price: 36000,
      photo: "/pos/mie-goreng.jpg",
      description: "Wok-tossed egg noodles, greens, soft egg",
      soldOut: false,
      stockNote: "14 portions left",
    },
    {
      id: "sate-ayam",
      name: "Sate Ayam Kacang",
      category: "Small Bites",
      price: 34000,
      photo: "/pos/sate-ayam.jpg",
      description: "Charcoal chicken skewers, warm peanut glaze",
      soldOut: false,
      stockNote: "10 sets left",
    },
    {
      id: "es-teh",
      name: "Es Teh Melati",
      category: "Drinks",
      price: 14000,
      photo: "/pos/es-teh.jpg",
      description: "Chilled jasmine tea with fresh lemon slice",
      soldOut: false,
      stockNote: "Fresh batch",
    },
    {
      id: "kopi-susu",
      name: "Es Kopi Gula Aren",
      category: "Drinks",
      price: 24000,
      photo: "/pos/kopi-susu.jpg",
      description: "Layered espresso, milk, palm sugar caramel",
      soldOut: false,
      stockNote: "House roast",
    },
  ],
  tickets: [
    {
      id: "t-101",
      number: "#101",
      tableLabel: "Table 4",
      items: [
        { dishId: "nasi-goreng", name: "Nasi Goreng Kampung", price: 38000, qty: 2 },
        { dishId: "es-teh", name: "Es Teh Melati", price: 14000, qty: 2 },
      ],
      subtotal: 104000,
      happyHourApplied: false,
      discount: 0,
      total: 104000,
      paymentMethod: "QRIS",
      amountTendered: 104000,
      change: 0,
      status: "served",
      note: "",
      createdAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    },
    {
      id: "t-102",
      number: "#102",
      tableLabel: "Table 2",
      items: [
        { dishId: "ayam-geprek", name: "Ayam Geprek Sambal", price: 42000, qty: 1 },
        { dishId: "sate-ayam", name: "Sate Ayam Kacang", price: 34000, qty: 1 },
        { dishId: "kopi-susu", name: "Es Kopi Gula Aren", price: 24000, qty: 2 },
      ],
      subtotal: 124000,
      happyHourApplied: true,
      discount: 24800,
      total: 99200,
      paymentMethod: "Card",
      amountTendered: 99200,
      change: 0,
      status: "preparing",
      note: "Sambal on the side",
      createdAt: new Date(Date.now() - 1000 * 60 * 9).toISOString(),
    },
  ],
  reservations: [
    {
      id: "r-1",
      guestName: "Raka Pratama",
      partySize: 4,
      time: "18:30",
      phone: "0812-5550-1920",
      type: "reservation",
      status: "booked",
      note: "Window table",
    },
    {
      id: "r-2",
      guestName: "Nadia Kusuma",
      partySize: 2,
      time: "19:00",
      phone: "0813-4410-8832",
      type: "reservation",
      status: "booked",
      note: "Birthday dessert",
    },
    {
      id: "r-3",
      guestName: "Dimas Arya",
      partySize: 3,
      time: "Now",
      phone: "0857-2201-4490",
      type: "waitlist",
      status: "waiting",
      note: "Quoted 15 min",
    },
  ],
};

export function loadPosState(): PosState {
  if (typeof window === "undefined") return INITIAL_POS_STATE;
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return INITIAL_POS_STATE;
    const parsed = JSON.parse(raw) as Partial<PosState>;
    if (!Array.isArray(parsed.dishes) || !Array.isArray(parsed.tickets)) {
      return INITIAL_POS_STATE;
    }
    return {
      dishes: parsed.dishes,
      tickets: parsed.tickets,
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      happyHourPercent:
        typeof parsed.happyHourPercent === "number" ? parsed.happyHourPercent : 20,
      nextTicketSeq:
        typeof parsed.nextTicketSeq === "number" ? parsed.nextTicketSeq : 103,
    };
  } catch {
    return INITIAL_POS_STATE;
  }
}

export function savePosState(state: PosState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors gracefully
  }
}
