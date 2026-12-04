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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      account_sessions: {
        Row: {
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_emails: {
        Row: {
          email: string
        }
        ComputedFields: never
        Insert: {
          email: string
        }
        Update: {
          email?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          audio_path: string | null
          body: string
          created_at: string
          created_by: string | null
          id: string
          image_path: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_path?: string | null
          title?: string | null
        }
        Update: {
          audio_path?: string | null
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_path?: string | null
          title?: string | null
        }
        Relationships: []
      }
      catalog_categories: {
        Row: {
          created_at: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalog_novels: {
        Row: {
          author: string | null
          cats: string[]
          cover_color: string | null
          cover_url: string | null
          format: string
          hidden: boolean
          name: string
          playlist: string | null
          shelf: string | null
          slug: string
          subtitle: string | null
          updated_at: string
          urdu: string | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          cats?: string[]
          cover_color?: string | null
          cover_url?: string | null
          format?: string
          hidden?: boolean
          name: string
          playlist?: string | null
          shelf?: string | null
          slug: string
          subtitle?: string | null
          updated_at?: string
          urdu?: string | null
        }
        Update: {
          author?: string | null
          cats?: string[]
          cover_color?: string | null
          cover_url?: string | null
          format?: string
          hidden?: boolean
          name?: string
          playlist?: string | null
          shelf?: string | null
          slug?: string
          subtitle?: string | null
          updated_at?: string
          urdu?: string | null
        }
        Relationships: []
      }
      catalog_videos: {
        Row: {
          created_at: string
          duration_sec: number
          ep: number | null
          hidden: boolean
          novel_slug: string
          published_at: string | null
          season: number | null
          share_url: string | null
          source: string
          thumb_url: string | null
          title: string
          updated_at: string
          video_id: string
          views: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_sec?: number
          ep?: number | null
          hidden?: boolean
          novel_slug: string
          published_at?: string | null
          season?: number | null
          share_url?: string | null
          source?: string
          thumb_url?: string | null
          title: string
          updated_at?: string
          video_id: string
          views?: number
        }
        Update: {
          created_at?: string
          duration_sec?: number
          ep?: number | null
          hidden?: boolean
          novel_slug?: string
          published_at?: string | null
          season?: number | null
          share_url?: string | null
          source?: string
          thumb_url?: string | null
          title?: string
          updated_at?: string
          video_id?: string
          views?: number
        }
        Relationships: []
      }
      feedback: {
        Row: {
          contact: string
          created_at: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          id?: string
          message: string
          name: string
        }
        Update: {
          contact?: string
          created_at?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      free_members: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          user_id?: string
        }
        Relationships: []
      }
      legacy_user_imports: {
        Row: {
          claimed_at: string | null
          cloud_user_id: string | null
          email: string
          legacy_user_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          cloud_user_id?: string | null
          email: string
          legacy_user_id: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          claimed_at?: string | null
          cloud_user_id?: string | null
          email?: string
          legacy_user_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      member_keys: {
        Row: {
          created_at: string
          email: string | null
          key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          key: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          key?: string
          user_id?: string
        }
        Relationships: []
      }
      membership_plans: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          description: string | null
          id: string
          months: number
          name: string
          price: number
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          months?: number
          name: string
          price?: number
          sort?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          months?: number
          name?: string
          price?: number
          sort?: number
        }
        Relationships: []
      }
      membership_settings: {
        Row: {
          id: number
          trial_days: number
          updated_at: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          trial_days?: number
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          id?: number
          trial_days?: number
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      memberships: {
        Row: {
          approved_by: string | null
          created_at: string
          ends_at: string
          id: string
          is_trial: boolean
          plan_id: string | null
          plan_name: string
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          ends_at: string
          id?: string
          is_trial?: boolean
          plan_id?: string | null
          plan_name: string
          starts_at?: string
          user_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          ends_at?: string
          id?: string
          is_trial?: boolean
          plan_id?: string | null
          plan_name?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: []
      }
      novel_pdfs: {
        Row: {
          file_path: string
          file_size: number | null
          novel_slug: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          file_path: string
          file_size?: number | null
          novel_slug: string
          uploaded_at?: string
        }
        Update: {
          file_path?: string
          file_size?: number | null
          novel_slug?: string
          uploaded_at?: string
        }
        Relationships: []
      }
      novel_stats: {
        Row: {
          novel_slug: string
          pdf_downloads: number
          pdf_reads: number
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          novel_slug: string
          pdf_downloads?: number
          pdf_reads?: number
          updated_at?: string
          views?: number
        }
        Update: {
          novel_slug?: string
          pdf_downloads?: number
          pdf_reads?: number
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      owner_lock: {
        Row: {
          code_hash: string
          id: number
          kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          id?: number
          kind: string
          updated_at?: string
        }
        Update: {
          code_hash?: string
          id?: number
          kind?: string
          updated_at?: string
        }
        Relationships: []
      }
      paid_episodes: {
        Row: {
          created_at: string
          episode_id: string
          novel_slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          episode_id: string
          novel_slug: string
        }
        Update: {
          created_at?: string
          episode_id?: string
          novel_slug?: string
        }
        Relationships: []
      }
      paid_novels: {
        Row: {
          novel_slug: string
          updated_at: string
          whole: boolean
        }
        ComputedFields: never
        Insert: {
          novel_slug: string
          updated_at?: string
          whole?: boolean
        }
        Update: {
          novel_slug?: string
          updated_at?: string
          whole?: boolean
        }
        Relationships: []
      }
      payment_server_keys: {
        Row: {
          id: number
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          token_hash: string
        }
        Update: {
          id?: number
          token_hash?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          membership_id: string | null
          months: number
          paid_at: string | null
          plan_id: string | null
          plan_name: string
          reference: string | null
          status: string
          tracker: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          membership_id?: string | null
          months: number
          paid_at?: string | null
          plan_id?: string | null
          plan_name: string
          reference?: string | null
          status?: string
          tracker?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          membership_id?: string | null
          months?: number
          paid_at?: string | null
          plan_id?: string | null
          plan_name?: string
          reference?: string | null
          status?: string
          tracker?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          country_code: string | null
          created_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          user_id: string
          username: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      reader_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          name: string
          replied_at: string | null
          reply: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          name: string
          replied_at?: string | null
          reply?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          name?: string
          replied_at?: string | null
          reply?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string
          created_at: string
          id: string
          name: string
          novel_slug: string
          owner_liked: boolean
          rating: number
          replied_at: string | null
          reply: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string
          created_at?: string
          id?: string
          name: string
          novel_slug: string
          owner_liked?: boolean
          rating: number
          replied_at?: string | null
          reply?: string | null
          user_id?: string | null
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          name?: string
          novel_slug?: string
          owner_liked?: boolean
          rating?: number
          replied_at?: string | null
          reply?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: number
          owner_photo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          owner_photo?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          owner_photo?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bump_stat: { Args: { _kind: string; _slug: string }; Returns: undefined }
      can_read_novel: { Args: { _slug: string }; Returns: boolean }
      check_owner_lock: { Args: { _code: string }; Returns: boolean }
      claim_device_session: { Args: { _device_id: string }; Returns: string }
      complete_payment: {
        Args: { _reference: string; _tracker: string }
        Returns: string
      }
      get_all_novel_views: {
        Args: Record<PropertyKey, never>
        Returns: {
          novel_slug: string
          views: number
        }[]
      }
      get_latest_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          comment: string
          created_at: string
          id: string
          name: string
          novel_slug: string
          owner_liked: boolean
          rating: number
          replied_at: string
          reply: string
        }[]
      }
      get_member_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          signed_in_members: number
          total_members: number
        }[]
      }
      get_membership_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          trial_days: number
          whatsapp_number: string
        }[]
      }
      get_novel_rating: {
        Args: { _slug: string }
        Returns: {
          avg_rating: number
          rating_count: number
        }[]
      }
      get_novel_reviews: {
        Args: { _slug: string }
        Returns: {
          comment: string
          created_at: string
          id: string
          name: string
          owner_liked: boolean
          rating: number
          replied_at: string
          reply: string
        }[]
      }
      get_novel_stats: {
        Args: { _slug: string }
        Returns: {
          pdf_downloads: number
          pdf_reads: number
          views: number
        }[]
      }
      get_owner_analytics: { Args: Record<PropertyKey, never>; Returns: Json }
      get_paid_rules: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          ref: string
          whole: boolean
        }[]
      }
      get_pdf_drive_id: { Args: { _slug: string }; Returns: string }
      get_reader_countries: {
        Args: Record<PropertyKey, never>
        Returns: {
          country_code: string
          readers: number
        }[]
      }
      get_reader_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          message: string
          name: string
          replied_at: string
          reply: string
        }[]
      }
      grant_free_access: { Args: { _email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      helper_find_reader: {
        Args: { _email: string }
        Returns: {
          country_code: string
          created_at: string
          email: string
          last_sign_in_at: string
          user_id: string
          username: string
        }[]
      }
      helper_set_password: {
        Args: { _email: string; _new_password: string }
        Returns: boolean
      }
      is_allowed_signup_email: { Args: { _email: string }; Returns: boolean }
      is_announcement_file: { Args: { _path: string }; Returns: boolean }
      is_registered_cover: { Args: { _path: string }; Returns: boolean }
      is_registered_pdf: { Args: { _path: string }; Returns: boolean }
      is_username_available: { Args: { _name: string }; Returns: boolean }
      list_novel_pdfs: {
        Args: Record<PropertyKey, never>
        Returns: {
          file_size: number
          novel_slug: string
          uploaded_at: string
        }[]
      }
      my_member_key: { Args: Record<PropertyKey, never>; Returns: string }
      owner_lock_kind: { Args: Record<PropertyKey, never>; Returns: string }
      server_complete_getpay: {
        Args: {
          _amount: number
          _reference: string
          _token: string
          _tracker: string
        }
        Returns: string
      }
      set_getpay_tracker: {
        Args: { _payment_id: string; _tracker: string }
        Returns: undefined
      }
      set_owner_lock: {
        Args: { _code: string; _kind: string }
        Returns: undefined
      }
      start_getpay_payment: {
        Args: { _plan_id: string }
        Returns: {
          amount: number
          currency: string
          payment_id: string
          plan_name: string
        }[]
      }
      verify_device_session: { Args: { _device_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "helper"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "helper"],
    },
  },
} as const
