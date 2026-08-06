export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      asset_requests: {
        Row: {
          admin_note: string | null
          asset_id: string | null
          category: string | null
          created_at: string
          estimated_cost: number | null
          manager_note: string | null
          reason: string | null
          request_id: string
          request_type: string
          requested_asset_name: string | null
          requester_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          admin_note?: string | null
          asset_id?: string | null
          category?: string | null
          created_at?: string
          estimated_cost?: number | null
          manager_note?: string | null
          reason?: string | null
          request_id?: string
          request_type: string
          requested_asset_name?: string | null
          requester_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          asset_id?: string | null
          category?: string | null
          created_at?: string
          estimated_cost?: number | null
          manager_note?: string | null
          reason?: string | null
          request_id?: string
          request_type?: string
          requested_asset_name?: string | null
          requester_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_requests_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["asset_id"]
          },
          {
            foreignKeyName: "asset_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      assets: {
        Row: {
          asset_id: string
          asset_name: string
          category: string
          created_at: string
          expiration_date: string | null
          purchase_cost: number | null
          serial: string | null
          status: string
          total_count: number | null
        }
        Insert: {
          asset_id?: string
          asset_name: string
          category: string
          created_at?: string
          expiration_date?: string | null
          purchase_cost?: number | null
          serial?: string | null
          status: string
          total_count?: number | null
        }
        Update: {
          asset_id?: string
          asset_name?: string
          category?: string
          created_at?: string
          expiration_date?: string | null
          purchase_cost?: number | null
          serial?: string | null
          status?: string
          total_count?: number | null
        }
        Relationships: []
      }
      checkout_assets: {
        Row: {
          asset_id: string
          checked_out_to: string
          checkout_id: string
          checkout_ts: string
          created_at: string
          note: string | null
        }
        Insert: {
          asset_id: string
          checked_out_to: string
          checkout_id?: string
          checkout_ts?: string
          created_at?: string
          note?: string | null
        }
        Update: {
          asset_id?: string
          checked_out_to?: string
          checkout_id?: string
          checkout_ts?: string
          created_at?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkout_assets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["asset_id"]
          },
          {
            foreignKeyName: "checkout_assets_checked_out_to_fkey"
            columns: ["checked_out_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      checkout_licenses: {
        Row: {
          checked_out_to: string
          checkout_id: string
          checkout_ts: string
          created_at: string
          license_id: string
          note: string | null
        }
        Insert: {
          checked_out_to: string
          checkout_id?: string
          checkout_ts?: string
          created_at?: string
          license_id: string
          note?: string | null
        }
        Update: {
          checked_out_to?: string
          checkout_id?: string
          checkout_ts?: string
          created_at?: string
          license_id?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkout_licenses_checked_out_to_fkey"
            columns: ["checked_out_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "checkout_licenses_license_id_fkey"
            columns: ["license_id"]
            isOneToOne: false
            referencedRelation: "software_licenses"
            referencedColumns: ["license_id"]
          },
        ]
      }
      software_licenses: {
        Row: {
          created_at: string
          expiration_date: string | null
          license_id: string
          product_key: string | null
          software_name: string
          total_count: number | null
        }
        Insert: {
          created_at?: string
          expiration_date?: string | null
          license_id?: string
          product_key?: string | null
          software_name: string
          total_count?: number | null
        }
        Update: {
          created_at?: string
          expiration_date?: string | null
          license_id?: string
          product_key?: string | null
          software_name?: string
          total_count?: number | null
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          role: string
          user_id: string
          user_name: string
        }
        Insert: {
          created_at?: string
          role: string
          user_id?: string
          user_name: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
