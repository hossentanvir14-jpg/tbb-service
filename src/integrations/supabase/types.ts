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
      cms_activity: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: string
          document_key: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: string
          document_key?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: string
          document_key?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_activity_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_assignments: {
        Row: {
          document_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          document_key: string
          user_id: string
        }
        Update: {
          document_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_assignments_document_key_fkey"
            columns: ["document_key"]
            isOneToOne: false
            referencedRelation: "cms_documents"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "cms_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_changes: {
        Row: {
          actor_id: string | null
          created_at: string
          document_key: string
          id: string
          label: string
          new_value: Json | null
          old_value: Json | null
          path: string[]
          scope: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          document_key: string
          id?: string
          label?: string
          new_value?: Json | null
          old_value?: Json | null
          path: string[]
          scope?: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          document_key?: string
          id?: string
          label?: string
          new_value?: Json | null
          old_value?: Json | null
          path?: string[]
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_changes_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_changes_document_key_fkey"
            columns: ["document_key"]
            isOneToOne: false
            referencedRelation: "cms_documents"
            referencedColumns: ["key"]
          },
        ]
      }
      cms_documents: {
        Row: {
          key: string
          published: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          published: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          key?: string
          published?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      cms_drafts: {
        Row: {
          content: NonNullable<Json>
          document_key: string
          revision: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          document_key: string
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          document_key?: string
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_drafts_document_key_fkey"
            columns: ["document_key"]
            isOneToOne: true
            referencedRelation: "cms_documents"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "cms_drafts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_media: {
        Row: {
          alt: string
          created_at: string
          created_by: string | null
          folder: string
          height: number | null
          id: string
          mime_type: string | null
          name: string
          size: number | null
          storage_path: string | null
          url: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt?: string
          created_at?: string
          created_by?: string | null
          folder?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          name: string
          size?: number | null
          storage_path?: string | null
          url: string
          width?: number | null
        }
        Update: {
          alt?: string
          created_at?: string
          created_by?: string | null
          folder?: string
          height?: number | null
          id?: string
          mime_type?: string | null
          name?: string
          size?: number | null
          storage_path?: string | null
          url?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cms_media_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_user_access: {
        Row: {
          invited_at: string | null
          invited_by: string | null
          permissions: string[] | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          invited_at?: string | null
          invited_by?: string | null
          permissions?: string[] | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          invited_at?: string | null
          invited_by?: string | null
          permissions?: string[] | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_user_access_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_user_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_versions: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          created_by: string | null
          document_key: string
          id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          document_key: string
          id?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          document_key?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cms_versions_document_key_fkey"
            columns: ["document_key"]
            isOneToOne: false
            referencedRelation: "cms_documents"
            referencedColumns: ["key"]
          },
        ]
      }
      ip_access_logs: {
        Row: {
          created_at: string
          detail: string
          email: string | null
          id: string
          ip: string | null
          kind: string
          outcome: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string
          email?: string | null
          id?: string
          ip?: string | null
          kind: string
          outcome: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: string
          email?: string | null
          id?: string
          ip?: string | null
          kind?: string
          outcome?: string
          user_id?: string | null
        }
        Relationships: []
      }
      ip_allowlist: {
        Row: {
          blocked_until: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          label: string
          network: unknown
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_until?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          label: string
          network: unknown
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          blocked_until?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          label?: string
          network?: unknown
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ip_allowlist_settings: {
        Row: {
          enabled: boolean
          id: boolean
          owner_user_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          owner_user_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: boolean
          owner_user_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ip_session_grants: {
        Row: {
          expires_at: string
          ip: unknown
          session_id: string
          user_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          ip: unknown
          session_id: string
          user_id: string
          verified_at?: string
        }
        Update: {
          expires_at?: string
          ip?: unknown
          session_id?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      nonvoice_order_imports: {
        Row: {
          created_at: string
          file_name: string
          id: string
          inserted: number
          rows_total: number
          skipped: number
          updated: number
          uploaded_by: string
          uploader_email: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          inserted?: number
          rows_total?: number
          skipped?: number
          updated?: number
          uploaded_by: string
          uploader_email?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          inserted?: number
          rows_total?: number
          skipped?: number
          updated?: number
          uploaded_by?: string
          uploader_email?: string | null
        }
        Relationships: []
      }
      nonvoice_orders: {
        Row: {
          author_eid: string | null
          author_id: string
          import_id: string | null
          invoice: string
          order_created_at: string
          status: string
          sub_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_eid?: string | null
          author_id: string
          import_id?: string | null
          invoice: string
          order_created_at: string
          status: string
          sub_status?: string | null
          updated_at?: string
        }
        Update: {
          author_eid?: string | null
          author_id?: string
          import_id?: string | null
          invoice?: string
          order_created_at?: string
          status?: string
          sub_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nonvoice_orders_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "nonvoice_order_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      nuport_public_lookups: {
        Row: {
          id: string
          invoice: string
          ip_hash: string
          looked_up_at: string
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          id?: string
          invoice: string
          ip_hash: string
          looked_up_at?: string
          ok?: boolean
        }
        Update: {
          id?: string
          invoice?: string
          ip_hash?: string
          looked_up_at?: string
          ok?: boolean
        }
        Relationships: []
      }
      nuport_recent_searches: {
        Row: {
          found: boolean
          id: string
          query: string
          searched_at: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          found?: boolean
          id?: string
          query: string
          searched_at?: string
          status?: string | null
          user_id?: string
        }
        Update: {
          found?: boolean
          id?: string
          query?: string
          searched_at?: string
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          sidebar_collapsed: boolean | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          sidebar_collapsed?: boolean | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          sidebar_collapsed?: boolean | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          candidate_name: string
          candidate_phone: string
          certification_date: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          employee_lob: string
          employee_name: string
          id: string
          interview_date: string | null
          notes: string
          paid_at: string | null
          payment_status: Database["public"]["Enums"]["referral_payment"]
          reward_amount: number | null
          status: Database["public"]["Enums"]["referral_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_name: string
          candidate_phone: string
          certification_date?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          employee_lob: string
          employee_name: string
          id?: string
          interview_date?: string | null
          notes?: string
          paid_at?: string | null
          payment_status?: Database["public"]["Enums"]["referral_payment"]
          reward_amount?: number | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          candidate_name?: string
          candidate_phone?: string
          certification_date?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          employee_lob?: string
          employee_name?: string
          id?: string
          interview_date?: string | null
          notes?: string
          paid_at?: string | null
          payment_status?: Database["public"]["Enums"]["referral_payment"]
          reward_amount?: number | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["cms_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: Database["public"]["Enums"]["cms_role"]
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["cms_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cms_accept_invite: { Args: Record<PropertyKey, never>; Returns: boolean }
      cms_actor_names: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          id: string
        }[]
      }
      cms_add_product: {
        Args: { group_index: number; link_position: number; new_page: Json }
        Returns: number
      }
      cms_all_permissions: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      cms_array_change_permissions: {
        Args: { after_value: Json; before_value: Json }
        Returns: undefined
      }
      cms_can_edit: { Args: { k: string }; Returns: boolean }
      cms_can_manage_referrals: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cms_check_tag_content: { Args: { site: Json }; Returns: undefined }
      cms_create_page: {
        Args: {
          action: string
          group_index: number
          link_position: number
          new_group: string
          new_page: Json
          section: string
        }
        Returns: number
      }
      cms_current_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["cms_role"]
      }
      cms_delete_page: {
        Args: { do_restore: boolean; page_slug: string }
        Returns: undefined
      }
      cms_discard: {
        Args: { expected_revision: number; k: string }
        Returns: undefined
      }
      cms_doc_area: { Args: { k: string; path: string[] }; Returns: string }
      cms_has_perm: { Args: { p: string }; Returns: boolean }
      cms_import_original: { Args: { payload: Json }; Returns: undefined }
      cms_link_page: {
        Args: {
          doc: Json
          gi: number
          new_group: string
          pos: number
          s: string
          section: string
          t: string
        }
        Returns: Json
      }
      cms_manage_user: {
        Args: {
          event: string
          full_name: string
          new_role: string
          new_status: string
          perms: string[]
          target: string
        }
        Returns: undefined
      }
      cms_my_permissions: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      cms_page_area: { Args: { kind: string; s: string }; Returns: string }
      cms_patch: {
        Args: {
          expected: Json
          k: string
          label: string
          new_value: Json
          path: string[]
          scope: string
        }
        Returns: string
      }
      cms_place_page: {
        Args: {
          group_index: number
          link_position: number
          new_group: string
          page_slug: string
          section: string
        }
        Returns: undefined
      }
      cms_publish: {
        Args: { expected_revision: number; k: string }
        Returns: undefined
      }
      cms_role_defaults: { Args: { r: string }; Returns: string[] }
      cms_save_draft: {
        Args: { expected_revision?: number; k: string; payload: Json }
        Returns: number
      }
      cms_set_access: {
        Args: {
          documents: string[]
          new_role: Database["public"]["Enums"]["cms_role"]
          target: string
        }
        Returns: undefined
      }
      cms_validate_site_access: { Args: { payload: Json }; Returns: undefined }
      ip_allowlist_block_temporarily: {
        Args: { _caller_ip: string; _id: string; _minutes: number }
        Returns: string
      }
      ip_allowlist_remove: {
        Args: { _caller_ip: string; _id: string }
        Returns: undefined
      }
      ip_allowlist_save: {
        Args: {
          _caller_ip: string
          _id: string
          _label: string
          _network: string
        }
        Returns: string
      }
      ip_allowlist_set_restriction: {
        Args: { _caller_ip: string; _enabled: boolean }
        Returns: undefined
      }
      ip_allowlist_toggle: {
        Args: { _caller_ip: string; _enabled: boolean; _id: string }
        Returns: undefined
      }
      ip_entry_active: {
        Args: { _blocked_until: string; _enabled: boolean }
        Returns: boolean
      }
      ip_gate_check: { Args: { _ip: string }; Returns: Json }
      ip_gate_log: {
        Args: {
          _detail: string
          _email: string
          _ip: string
          _outcome: string
          _user: string
        }
        Returns: undefined
      }
      ip_gate_log_denied: {
        Args: { _ip: string; _path: string; _reason: string }
        Returns: undefined
      }
      ip_log_admin: {
        Args: { _detail: string; _ip: string; _outcome: string }
        Returns: undefined
      }
      ip_login_precheck: {
        Args: { _email: string; _ip: string }
        Returns: Json
      }
      ip_require_manager: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      ip_session_allowed: { Args: Record<PropertyKey, never>; Returns: boolean }
      ip_verify_session: {
        Args: {
          _email: string
          _event: string
          _ip: string
          _session: string
          _user: string
        }
        Returns: Json
      }
    }
    Enums: {
      cms_role: "super_admin" | "content_admin" | "editor" | "viewer"
      referral_payment: "unpaid" | "paid"
      referral_status:
        | "pending"
        | "interview_scheduled"
        | "selected"
        | "training"
        | "certified"
        | "rejected"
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
      cms_role: ["super_admin", "content_admin", "editor", "viewer"],
      referral_payment: ["unpaid", "paid"],
      referral_status: [
        "pending",
        "interview_scheduled",
        "selected",
        "training",
        "certified",
        "rejected",
      ],
    },
  },
} as const
