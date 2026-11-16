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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      eu_countries: {
        Row: {
          active: boolean
          created_at: string
          eurostat_geo: string
          is_eu_member: boolean
          iso2: string
          iso3: string
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          eurostat_geo: string
          is_eu_member?: boolean
          iso2: string
          iso3: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          eurostat_geo?: string
          is_eu_member?: boolean
          iso2?: string
          iso3?: string
          name?: string
        }
        Relationships: []
      }
      eurostat_change_review: {
        Row: {
          api_dimensions: Json
          change_key: string
          change_type: string
          country_iso2: string | null
          dataset_code: string
          eurostat_updated_at: string | null
          first_detected_at: string
          id: number
          indicator_id: string | null
          last_detected_at: string
          live_flag: string | null
          live_value: number | null
          observation_id: number | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          stored_flag: string | null
          stored_value: number | null
          sync_run_id: string
          times_detected: number
          year: number
        }
        Insert: {
          api_dimensions: Json
          change_key: string
          change_type: string
          country_iso2?: string | null
          dataset_code: string
          eurostat_updated_at?: string | null
          first_detected_at?: string
          id?: never
          indicator_id?: string | null
          last_detected_at?: string
          live_flag?: string | null
          live_value?: number | null
          observation_id?: number | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          stored_flag?: string | null
          stored_value?: number | null
          sync_run_id: string
          times_detected?: number
          year: number
        }
        Update: {
          api_dimensions?: Json
          change_key?: string
          change_type?: string
          country_iso2?: string | null
          dataset_code?: string
          eurostat_updated_at?: string | null
          first_detected_at?: string
          id?: never
          indicator_id?: string | null
          last_detected_at?: string
          live_flag?: string | null
          live_value?: number | null
          observation_id?: number | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          stored_flag?: string | null
          stored_value?: number | null
          sync_run_id?: string
          times_detected?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "eurostat_change_review_dataset_code_fkey"
            columns: ["dataset_code"]
            isOneToOne: false
            referencedRelation: "eurostat_datasets"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "eurostat_change_review_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: false
            referencedRelation: "market_observation_quality"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eurostat_change_review_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: false
            referencedRelation: "market_observations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eurostat_change_review_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      eurostat_csv_staging: {
        Row: {
          age_group: string | null
          country: string | null
          dataset_code: string | null
          enterprise_size: string | null
          extra_dimensions: string | null
          flag: string | null
          id: number
          indicator_id: string | null
          industry: string | null
          loaded_at: string
          raw_row: Json | null
          row_number: number | null
          source_updated_at: string | null
          sync_run_id: string | null
          time_period: string | null
          unit: string | null
          validation_errors: string[] | null
          validation_status: string | null
          value: string | null
          year: string | null
        }
        Insert: {
          age_group?: string | null
          country?: string | null
          dataset_code?: string | null
          enterprise_size?: string | null
          extra_dimensions?: string | null
          flag?: string | null
          id?: never
          indicator_id?: string | null
          industry?: string | null
          loaded_at?: string
          raw_row?: Json | null
          row_number?: number | null
          source_updated_at?: string | null
          sync_run_id?: string | null
          time_period?: string | null
          unit?: string | null
          validation_errors?: string[] | null
          validation_status?: string | null
          value?: string | null
          year?: string | null
        }
        Update: {
          age_group?: string | null
          country?: string | null
          dataset_code?: string | null
          enterprise_size?: string | null
          extra_dimensions?: string | null
          flag?: string | null
          id?: never
          indicator_id?: string | null
          industry?: string | null
          loaded_at?: string
          raw_row?: Json | null
          row_number?: number | null
          source_updated_at?: string | null
          sync_run_id?: string | null
          time_period?: string | null
          unit?: string | null
          validation_errors?: string[] | null
          validation_status?: string | null
          value?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eurostat_csv_staging_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      eurostat_datasets: {
        Row: {
          active: boolean
          api_endpoint: string | null
          code: string
          created_at: string
          description: string | null
          eurostat_last_update: string | null
          frequency: string | null
          last_synced_at: string | null
          license: string | null
          source_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          api_endpoint?: string | null
          code: string
          created_at?: string
          description?: string | null
          eurostat_last_update?: string | null
          frequency?: string | null
          last_synced_at?: string | null
          license?: string | null
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          api_endpoint?: string | null
          code?: string
          created_at?: string
          description?: string | null
          eurostat_last_update?: string | null
          frequency?: string | null
          last_synced_at?: string | null
          license?: string | null
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      indicators: {
        Row: {
          approved: boolean
          created_at: string
          criterion_id: string | null
          dataset_code: string
          default_filters: Json
          definition_source: string | null
          denominator: string | null
          description: string | null
          higher_is_better: boolean | null
          id: string
          indicator_code: string | null
          indicator_code_kind: string | null
          name: string
          official_indicator_dimension: string | null
          reference_period_note: string | null
          scoring_approved: boolean
          unit: string
          unit_label: string | null
          unit_multiplier: number
          updated_at: string
        }
        Insert: {
          approved?: boolean
          created_at?: string
          criterion_id?: string | null
          dataset_code: string
          default_filters?: Json
          definition_source?: string | null
          denominator?: string | null
          description?: string | null
          higher_is_better?: boolean | null
          id: string
          indicator_code?: string | null
          indicator_code_kind?: string | null
          name: string
          official_indicator_dimension?: string | null
          reference_period_note?: string | null
          scoring_approved?: boolean
          unit: string
          unit_label?: string | null
          unit_multiplier?: number
          updated_at?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          criterion_id?: string | null
          dataset_code?: string
          default_filters?: Json
          definition_source?: string | null
          denominator?: string | null
          description?: string | null
          higher_is_better?: boolean | null
          id?: string
          indicator_code?: string | null
          indicator_code_kind?: string | null
          name?: string
          official_indicator_dimension?: string | null
          reference_period_note?: string | null
          scoring_approved?: boolean
          unit?: string
          unit_label?: string | null
          unit_multiplier?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "indicators_dataset_code_fkey"
            columns: ["dataset_code"]
            isOneToOne: false
            referencedRelation: "eurostat_datasets"
            referencedColumns: ["code"]
          },
        ]
      }
      market_observation_history: {
        Row: {
          change_type: string
          flag: string | null
          id: number
          observation_id: number
          quality: Database["public"]["Enums"]["obs_quality"]
          sync_run_id: string | null
          unit: string
          valid_from: string
          valid_to: string
          value: number | null
        }
        Insert: {
          change_type: string
          flag?: string | null
          id?: never
          observation_id: number
          quality: Database["public"]["Enums"]["obs_quality"]
          sync_run_id?: string | null
          unit: string
          valid_from: string
          valid_to?: string
          value?: number | null
        }
        Update: {
          change_type?: string
          flag?: string | null
          id?: never
          observation_id?: number
          quality?: Database["public"]["Enums"]["obs_quality"]
          sync_run_id?: string | null
          unit?: string
          valid_from?: string
          valid_to?: string
          value?: number | null
        }
        Relationships: []
      }
      market_observations: {
        Row: {
          activity_reference_year: number | null
          age_group: string
          country_iso2: string
          created_at: string
          enterprise_size: string
          eurostat_geo: string | null
          extra_dimensions: Json
          flag: string | null
          id: number
          indicator_id: string
          industry: string
          last_sync_run_id: string | null
          missing_reason: string | null
          observation_status: string | null
          provenance: Json
          published: boolean
          quality: Database["public"]["Enums"]["obs_quality"]
          scoring_approved: boolean
          series_id: string | null
          source_observation_id: string | null
          source_updated_at: string | null
          source_value_token: string | null
          time_period: string
          unit: string
          updated_at: string
          value: number | null
          year: number
        }
        Insert: {
          activity_reference_year?: number | null
          age_group?: string
          country_iso2: string
          created_at?: string
          enterprise_size?: string
          eurostat_geo?: string | null
          extra_dimensions?: Json
          flag?: string | null
          id?: never
          indicator_id: string
          industry?: string
          last_sync_run_id?: string | null
          missing_reason?: string | null
          observation_status?: string | null
          provenance?: Json
          published?: boolean
          quality?: Database["public"]["Enums"]["obs_quality"]
          scoring_approved?: boolean
          series_id?: string | null
          source_observation_id?: string | null
          source_updated_at?: string | null
          source_value_token?: string | null
          time_period?: string
          unit: string
          updated_at?: string
          value?: number | null
          year: number
        }
        Update: {
          activity_reference_year?: number | null
          age_group?: string
          country_iso2?: string
          created_at?: string
          enterprise_size?: string
          eurostat_geo?: string | null
          extra_dimensions?: Json
          flag?: string | null
          id?: never
          indicator_id?: string
          industry?: string
          last_sync_run_id?: string | null
          missing_reason?: string | null
          observation_status?: string | null
          provenance?: Json
          published?: boolean
          quality?: Database["public"]["Enums"]["obs_quality"]
          scoring_approved?: boolean
          series_id?: string | null
          source_observation_id?: string | null
          source_updated_at?: string | null
          source_value_token?: string | null
          time_period?: string
          unit?: string
          updated_at?: string
          value?: number | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_observations_country_iso2_fkey"
            columns: ["country_iso2"]
            isOneToOne: false
            referencedRelation: "eu_countries"
            referencedColumns: ["iso2"]
          },
          {
            foreignKeyName: "market_observations_flag_fkey"
            columns: ["flag"]
            isOneToOne: false
            referencedRelation: "observation_flags"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "market_observations_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "indicators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_observations_last_sync_run_id_fkey"
            columns: ["last_sync_run_id"]
            isOneToOne: false
            referencedRelation: "sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      observation_flags: {
        Row: {
          code: string
          description: string | null
          label: string
          quality: Database["public"]["Enums"]["obs_quality"]
        }
        Insert: {
          code: string
          description?: string | null
          label: string
          quality: Database["public"]["Enums"]["obs_quality"]
        }
        Update: {
          code?: string
          description?: string | null
          label?: string
          quality?: Database["public"]["Enums"]["obs_quality"]
        }
        Relationships: []
      }
      sync_errors: {
        Row: {
          context: Json
          created_at: string
          id: number
          message: string
          row_ref: string | null
          severity: string
          sync_run_id: string
        }
        Insert: {
          context?: Json
          created_at?: string
          id?: never
          message: string
          row_ref?: string | null
          severity?: string
          sync_run_id: string
        }
        Update: {
          context?: Json
          created_at?: string
          id?: never
          message?: string
          row_ref?: string | null
          severity?: string
          sync_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_errors_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_runs: {
        Row: {
          dataset_code: string | null
          dry_run: boolean
          file_sha256: string | null
          finished_at: string | null
          id: string
          notes: string | null
          rows_inserted: number
          rows_read: number
          rows_rejected: number
          rows_unchanged: number
          rows_updated: number
          source: string
          source_reference: string | null
          started_at: string
          status: Database["public"]["Enums"]["sync_status"]
        }
        Insert: {
          dataset_code?: string | null
          dry_run?: boolean
          file_sha256?: string | null
          finished_at?: string | null
          id?: string
          notes?: string | null
          rows_inserted?: number
          rows_read?: number
          rows_rejected?: number
          rows_unchanged?: number
          rows_updated?: number
          source: string
          source_reference?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["sync_status"]
        }
        Update: {
          dataset_code?: string | null
          dry_run?: boolean
          file_sha256?: string | null
          finished_at?: string | null
          id?: string
          notes?: string | null
          rows_inserted?: number
          rows_read?: number
          rows_rejected?: number
          rows_unchanged?: number
          rows_updated?: number
          source?: string
          source_reference?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["sync_status"]
        }
        Relationships: [
          {
            foreignKeyName: "sync_runs_dataset_code_fkey"
            columns: ["dataset_code"]
            isOneToOne: false
            referencedRelation: "eurostat_datasets"
            referencedColumns: ["code"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      market_observation_quality: {
        Row: {
          id: number | null
          is_break_in_series: boolean | null
          is_estimated: boolean | null
          is_low_reliability: boolean | null
          is_provisional: boolean | null
          original_flag: string | null
          quality_class: string | null
          scoring_guidance: string | null
          source_observation_id: string | null
        }
        Insert: {
          id?: number | null
          is_break_in_series?: never
          is_estimated?: never
          is_low_reliability?: never
          is_provisional?: never
          original_flag?: string | null
          quality_class?: never
          scoring_guidance?: never
          source_observation_id?: string | null
        }
        Update: {
          id?: number | null
          is_break_in_series?: never
          is_estimated?: never
          is_low_reliability?: never
          is_provisional?: never
          original_flag?: string | null
          quality_class?: never
          scoring_guidance?: never
          source_observation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "market_observations_flag_fkey"
            columns: ["original_flag"]
            isOneToOne: false
            referencedRelation: "observation_flags"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Functions: {
      classify_eurostat_flag: { Args: { _flag: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      obs_quality:
        | "ok"
        | "provisional"
        | "estimated"
        | "break_in_series"
        | "low_reliability"
        | "confidential"
        | "missing"
        | "rejected"
      sync_status: "running" | "succeeded" | "partial" | "failed"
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
      app_role: ["admin", "user"],
      obs_quality: [
        "ok",
        "provisional",
        "estimated",
        "break_in_series",
        "low_reliability",
        "confidential",
        "missing",
        "rejected",
      ],
      sync_status: ["running", "succeeded", "partial", "failed"],
    },
  },
} as const
