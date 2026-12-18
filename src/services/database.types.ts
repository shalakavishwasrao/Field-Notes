export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      shops: Table<
        { id: string; name: string; address: string; contact: string; created_at: string },
        { id?: string; name: string; address?: string; contact?: string; created_at?: string },
        { name?: string; address?: string; contact?: string }
      >;
      agent_shop_assignments: Table<
        { agent_id: string; shop_id: string; assigned_at: string },
        { agent_id: string; shop_id: string; assigned_at?: string },
        { agent_id?: string; shop_id?: string }
      >;
      visits: Table<
        {
          id: string;
          client_visit_id: string;
          agent_id: string;
          shop_id: string;
          shop_name: string;
          outcome: string;
          notes: string;
          created_at: string;
          date_key: string;
          follow_up_date: string | null;
          location: Json | null;
          products: Json;
        },
        {
          id?: string;
          client_visit_id: string;
          agent_id: string;
          shop_id: string;
          shop_name: string;
          outcome: string;
          notes: string;
          created_at: string;
          date_key: string;
          follow_up_date?: string | null;
          location?: Json | null;
          products?: Json;
        },
        {
          client_visit_id?: string;
          agent_id?: string;
          shop_id?: string;
          shop_name?: string;
          outcome?: string;
          notes?: string;
          created_at?: string;
          date_key?: string;
          follow_up_date?: string | null;
          location?: Json | null;
          products?: Json;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
