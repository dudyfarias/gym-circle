import type { PostCaptionMode } from "./post-caption";
import type { Database } from "../database.types";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type GymRow = Database["public"]["Tables"]["gyms"]["Row"];
export type UserGymRow = Database["public"]["Tables"]["user_gyms"]["Row"];
export type ConversationRow = Database["public"]["Tables"]["conversations"]["Row"];
export type ConversationParticipantRow =
  Database["public"]["Tables"]["conversation_participants"]["Row"];
export type PostLikeRow = Database["public"]["Tables"]["post_likes"]["Row"];
export type PostCommentLikeRow =
  Database["public"]["Tables"]["post_comment_likes"]["Row"];
export type PostParticipantRow =
  Database["public"]["Tables"]["post_participants"]["Row"];
export type StoryLikeRow = Database["public"]["Tables"]["story_likes"]["Row"];
export type StoryMuteRow = Database["public"]["Tables"]["story_mutes"]["Row"];
export type StoryParticipantRow =
  Database["public"]["Tables"]["story_participants"]["Row"];
export type StoryViewRow = Database["public"]["Tables"]["story_views"]["Row"];
export type PostMuteRow = Database["public"]["Tables"]["post_mutes"]["Row"];
export type PostMediaRow = Database["public"]["Tables"]["post_media"]["Row"];
export type PostCommentRow = Database["public"]["Tables"]["post_comments"]["Row"];
export type CheckinRow = Database["public"]["Tables"]["checkins"]["Row"];
export type UserActivityDayRow =
  Database["public"]["Tables"]["user_activity_days"]["Row"];
export type StreakRestoreEventRow =
  Database["public"]["Tables"]["streak_restore_events"]["Row"];
export type StreakRestoredDayRow =
  Database["public"]["Tables"]["streak_restored_days"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
export type PushSubscriptionRow =
  Database["public"]["Tables"]["push_subscriptions"]["Row"];
export type DevicePushTokenRow =
  Database["public"]["Tables"]["device_push_tokens"]["Row"];
export type AnalyticsEventRow =
  Database["public"]["Tables"]["analytics_events"]["Row"];
export type UserBlockRow = Database["public"]["Tables"]["user_blocks"]["Row"];
export type ReportRow = Database["public"]["Tables"]["reports"]["Row"];
export type AccountDeletionRequestRow =
  Database["public"]["Tables"]["account_deletion_requests"]["Row"];
export type LegalAcceptanceRow =
  Database["public"]["Tables"]["legal_acceptances"]["Row"];
export type AlphaAdminDailyMetricRow =
  Database["public"]["Views"]["alpha_admin_daily_metrics"]["Row"];
export type AlphaAdminSummaryRow =
  Database["public"]["Views"]["alpha_admin_summary"]["Row"];

export type PostMediaType = "image" | "video";
export type PostLocationSource = "none" | "gym" | "current" | "custom";
export type StoredFollowStatus = "pending" | "accepted";

export type PostRow = Database["public"]["Tables"]["posts"]["Row"] & {
  media_type: PostMediaType;
  location_source: PostLocationSource;
};

export type StoryRow = Database["public"]["Tables"]["stories"]["Row"] & {
  media_type: PostMediaType;
};

export type FollowRow = Database["public"]["Tables"]["follows"]["Row"] & {
  status: StoredFollowStatus;
};

export type DirectMessageRow =
  Omit<Database["public"]["Tables"]["direct_messages"]["Row"], "media_type"> & {
    media_type: PostMediaType | null;
  };

export type UserStatsRow =
  Omit<
    Database["public"]["Views"]["user_stats_live"]["Row"],
    | "user_id"
    | "current_streak"
    | "best_streak"
    | "workouts_this_month"
    | "active_days_this_year"
    | "badge_is_active_today"
  > & {
    user_id: string;
    current_streak: number;
    best_streak: number;
    workouts_this_month: number;
    active_days_this_year: number;
    badge_is_active_today: boolean;
  };

export type FeedPostRow =
  Omit<
    Database["public"]["Views"]["feed_posts"]["Row"],
    | "id"
    | "user_id"
    | "image_url"
    | "media_type"
    | "location_source"
    | "created_at"
    | "workout_date"
    | "likes_count"
    | "comments_count"
  > & {
    id: string;
    user_id: string;
    image_url: string;
    media_type: PostMediaType;
    location_source: PostLocationSource;
    created_at: string;
    workout_date: string;
    likes_count: number;
    comments_count: number;
    thumbnail_url?: string | null;
    poster_url?: string | null;
    media_width?: number | null;
    media_height?: number | null;
    media_duration_seconds?: number | null;
    blur_data_url?: string | null;
    // P0.1 — métricas da activity de origem (get_home_feed via
    // source_activity_id); null em posts que não vieram de treino.
    workout_activity_type?: string | null;
    workout_origin?: string | null;
    workout_source_app?: string | null;
    workout_elapsed_s?: number | null;
    workout_moving_s?: number | null;
    workout_distance_m?: number | null;
    workout_elevation_gain_m?: number | null;
    workout_avg_hr?: number | null;
    workout_max_hr?: number | null;
    workout_active_calories?: number | null;
    workout_total_calories?: number | null;
    workout_health_metadata?: Record<string, unknown> | null;
    workout_route?: number[][] | null;
    workout_strength_sets?:
      | {
          reps: number;
          weight_kg: number | null;
          exercise?: string | null;
          exercise_id?: string | null;
          target_kind?: "reps" | "failure" | "duration" | null;
          duration_seconds?: number | null;
          technique_id?: string | null;
          technique_name?: string | null;
          technique_notes?: string | null;
        }[]
      | null;
    workout_started_at?: string | null;
    workout_ended_at?: string | null;
    workout_record_highlights?:
      | {
          id: string;
          metric_key: string;
          exercise_id?: string | null;
          exercise_name?: string | null;
          value: number;
          unit: string;
          reps?: number | null;
          is_estimated?: boolean;
          achieved_at?: string | null;
        }[]
      | null;
  };

/**
 * Sprint 13 — um item de mídia do carrossel. Os campos espelham as colunas de
 * mídia do post (capa = item 0). Usado pra montar post_media na criação.
 */
export type PostMediaInput = {
  mediaType: PostMediaType;
  imageUrl: string;
  thumbnailUrl?: string | null;
  posterUrl?: string | null;
  blurDataUrl?: string | null;
  mediaWidth?: number | null;
  mediaHeight?: number | null;
  mediaDurationSeconds?: number | null;
  /** Legenda desta mídia. null/"" remove a linha em post_media_caption. */
  caption?: string | null;
};

export type CreatePostInput = {
  /** Check-in que este post promove. Mantém streak/histórico sem duplicar o feed. */
  sourceCheckinId?: string | null;
  /** Atividade rastreada que este post compartilha (rastreio de treino). */
  sourceActivityId?: string | null;
  imageUrl: string;
  mediaType: PostMediaType;
  thumbnailUrl?: string | null;
  posterUrl?: string | null;
  mediaWidth?: number | null;
  mediaHeight?: number | null;
  mediaDurationSeconds?: number | null;
  blurDataUrl?: string | null;
  caption: string;
  workoutType?: string | null;
  // Sprint 13 — até 5 tags; workoutType (singular) = primeira (retrocompat).
  workoutTypes?: string[] | null;
  // Sprint 13 — carrossel: lista ordenada COMPLETA (inclui a capa = item 0).
  // Quando length > 1, vira linhas em post_media. Ausente/1 = post single.
  media?: PostMediaInput[];
  captionMode?: PostCaptionMode;
  gymId: string | null;
  workoutDate?: string;
  /**
   * "Registrar treino" — post retroativo de um dia já treinado mas sem mídia.
   * Quando presente, backdata o created_at (ISO) pro post NÃO subir no topo do
   * feed dos amigos; ele só preenche o calendário/perfil (workoutDate cai na
   * célula certa). Ausente = post normal (DB usa now()).
   */
  createdAt?: string;
  locationSource?: PostLocationSource;
  locationName?: string | null;
  locationLatitude?: number | null;
  locationLongitude?: number | null;
  locationGoogleMapsUrl?: string | null;
};

export type CreateStoryInput = {
  mediaUrl: string;
  mediaType: PostMediaType;
  thumbnailUrl?: string | null;
  posterUrl?: string | null;
  mediaWidth?: number | null;
  mediaHeight?: number | null;
  mediaDurationSeconds?: number | null;
  blurDataUrl?: string | null;
  gymId: string | null;
  workoutType: string | null;
};

export type EnrichedPost = FeedPostRow & {
  liked_by_me: boolean;
  comment_previews: Array<
    PostCommentRow & {
      author_username: string;
      author_display_name: string;
      author_badge_active: boolean | null;
      author_current_streak: number | null;
    }
  >;
};

export type EnrichedStory = StoryRow & {
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  author_current_streak: number | null;
  author_badge_active: boolean | null;
};

export type StreakLevelId = "iniciante" | "consistente" | "elite" | "lendario";

export type StreakLevel = {
  id: StreakLevelId;
  label: string;
  shortLabel: string;
  minDays: number;
  nextLevelAt: number | null;
  tone: "cyan" | "electric" | "blue" | "deep";
};
