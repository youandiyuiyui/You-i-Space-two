/**
 * Supabase Database 型（手書き・Pass 1 で利用するテーブル/ビュー/RPC）。
 * 将来的には `supabase gen types typescript` で自動生成に置き換え可能。
 */
export type PostType = "support" | "receive";
export type PostStatus = "open" | "closed";
export type TaskStatus = "open" | "completed" | "cancelled";

type Timestamps = {
  created_at: string;
  updated_at: string;
};

export type ProfileRow = {
  id: string;
  full_name: string | null;
  nickname: string;
  bio: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  verify_requested: boolean;
  verify_requested_at: string | null;
  is_deleted: boolean;
} & Timestamps;

export type PublicProfileRow = {
  id: string;
  nickname: string;
  bio: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  created_at: string;
};

export type CategoryRow = {
  id: number;
  slug: string;
  label: string;
  applies_to: "support" | "receive" | "both";
};

export type PostRow = {
  id: string;
  author_id: string;
  type: PostType;
  title: string;
  prefecture: string | null;
  city: string | null;
  detail: string | null;
  status: PostStatus;
} & Timestamps;

export type PostImageRow = {
  id: string;
  post_id: string;
  storage_path: string;
  created_at: string;
};

export type TaskRow = {
  id: string;
  post_id: string;
  poster_id: string;
  applicant_id: string;
  poster_side: PostType;
  status: TaskStatus;
  completed_by: string | null;
  completed_at: string | null;
  created_at: string;
};

export type MessageRow = {
  id: string;
  task_id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
};

export type ReviewRow = {
  id: string;
  task_id: string;
  reviewer_id: string;
  reviewee_id: string;
  stars: number;
  comment: string | null;
  created_at: string;
};

export type ProfileStatsRow = {
  profile_id: string;
  review_count: number;
  avg_stars: number | null;
};

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type View<Row> = { Row: Row; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Pick<ProfileRow, "id"> & Partial<ProfileRow>,
        Partial<ProfileRow>
      >;
      categories: Table<CategoryRow>;
      posts: Table<
        PostRow,
        Pick<PostRow, "author_id" | "type" | "title"> & Partial<PostRow>
      >;
      post_categories: Table<{ post_id: string; category_id: number }>;
      post_images: Table<
        PostImageRow,
        Pick<PostImageRow, "post_id" | "storage_path">
      >;
      post_favorites: Table<{
        user_id: string;
        post_id: string;
        created_at: string;
      }>;
      post_comments: Table<{
        id: string;
        post_id: string;
        author_id: string;
        body: string;
        created_at: string;
      }>;
      tasks: Table<
        TaskRow,
        Pick<TaskRow, "post_id" | "poster_id" | "applicant_id" | "poster_side">
      >;
      messages: Table<
        MessageRow,
        Pick<MessageRow, "task_id" | "sender_id"> & Partial<MessageRow>
      >;
      message_images: Table<{
        id: string;
        message_id: string;
        task_id: string;
        storage_path: string;
        created_at: string;
      }>;
      reviews: Table<
        ReviewRow,
        Pick<ReviewRow, "task_id" | "reviewer_id" | "reviewee_id" | "stars"> &
          Partial<ReviewRow>
      >;
      reports: Table<{
        id: string;
        reporter_id: string;
        target_type: "post" | "user" | "message" | "comment";
        target_id: string | null;
        target_uid: string | null;
        reason: string;
        detail: string | null;
        created_at: string;
      }>;
      user_blocks: Table<{
        blocker_id: string;
        blocked_id: string;
        created_at: string;
      }>;
      community_posts: Table<{
        id: string;
        author_id: string;
        body: string;
        image_path: string | null;
        created_at: string;
      }>;
    };
    Views: {
      public_profiles: View<PublicProfileRow>;
      profile_stats: View<ProfileStatsRow>;
      profile_support_stats: View<{
        profile_id: string;
        completed_count: number;
      }>;
    };
    Functions: {
      complete_task: { Args: { p_task_id: string }; Returns: undefined };
      cancel_task: { Args: { p_task_id: string }; Returns: undefined };
      is_blocked: { Args: { a: string; b: string }; Returns: boolean };
      get_public_profile: {
        Args: { p_id: string };
        Returns: PublicProfileRow[];
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
