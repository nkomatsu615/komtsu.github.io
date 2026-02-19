export interface Client {
  id: number;
  name: string;
  contact_person: string | null;
  email: string | null;
  internal_responsible: string | null;
  status: 'pending' | 'collecting' | 'confirmed' | 'rejected';
  interaction_start_date: string | null;
  last_interaction_date: string | null;
  interview_status: 'none' | 'negotiating' | 'scheduled' | 'published' | 'reported';
  interview_date: string | null;
  created_at: string;
  expiry_date?: string | null;
  needs_approval?: number;
  asset_count?: number;
  alerts?: string[];
}

export interface LogoAsset {
  id: number;
  client_id: number;
  file_type: string;
  drive_link: string;
  uploaded_at: string;
}

export interface UsageConstraint {
  id: number;
  client_id: number;
  expiry_date: string | null;
  needs_approval: number;
  notes: string | null;
}

export interface Agreement {
  id: number;
  client_id: number;
  type: 'internal_form' | 'client_form' | 'email_proof';
  link_or_proof: string | null;
}

export interface Product {
  id: number;
  name: string;
}

export interface ClientDetail extends Client {
  assets: LogoAsset[];
  constraints: UsageConstraint | null;
  agreement: Agreement | null;
  products: Product[];
}
