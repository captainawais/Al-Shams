export interface SetupStatus {
  is_configured: boolean;
}

export interface SetupInitializeInput {
  business_name: string;
  business_type?: string;
  owner_name?: string;
  phone?: string;
  address?: string;
  logo?: File | null;
  printer_name?: string;
  printer_paper_width?: number;
  printer_paper_height?: number;
  admin_username: string;
  admin_password: string;
}
