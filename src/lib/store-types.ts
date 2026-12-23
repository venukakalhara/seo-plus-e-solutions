export type Product = {
  id: string; title: string; titleSi: string; description: string; descriptionSi: string;
  category: string; duration: string; durationSi: string; price: number;
  available: boolean; published: boolean; updatedAt: string;
};
export type Entry = {
  id: string; kind: 'blog' | 'project'; title: string; titleSi: string;
  summary: string; summarySi: string; body: string; bodySi: string;
  published: boolean; updatedAt: string;
};
export type SubscriptionTerm = {
  start: string;
  end: string;
  amount: number; // Total for this term in LKR cents, across all seats.
  paidOn: string | null;
};
export type Order = {
  terms?: SubscriptionTerm[];
  revision?: number;
  id: string; productId: string; productTitle: string; customer: string;
  phone: string; quantity: number; unitPrice: number; duration: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  expiresOn?: string;
  notes: string; createdAt: string; updatedAt: string;
};
export const enquiryStatuses = ['new', 'contacted', 'quoted', 'closed'] as const;
export type EnquiryStatus = typeof enquiryStatuses[number];
export type EnquiryRecord = {
  status?: EnquiryStatus;
  notes?: string;
  updatedAt?: string;
  revision?: number;
  phone?: string; id: string; name: string; email: string; service: string; message: string; createdAt: string };
export type BillingItem = {description:string;quantity:number;rate:number};
export type BillingDocument = {
  id:string;kind:'invoice'|'quotation';customer:string;contact:string;issued:string;until:string;
  items:BillingItem[];notes:string;discount:number;source:string;
};
export type DashboardData = {
  documents:BillingDocument[];
  notifications:{configured:boolean;scheduled:boolean;waiting:number;retries:number;latest:number};
 products: Product[]; entries: Entry[]; orders: Order[]; enquiries: EnquiryRecord[] };
