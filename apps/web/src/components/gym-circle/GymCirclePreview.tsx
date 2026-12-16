"use client";

import dynamic from "next/dynamic";
import type { MediaUploadProgress } from "./resumableUpload";
import {
  type TouchEvent,
  type UIEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useGymCircleServices } from "@gym-circle/core/hooks";
import {
  calculateDistanceKm,
  formatDistanceKm,
  type Coordinates,
} from "@gym-circle/core";
import { RefreshCw } from "lucide-react";
import { AnnouncementOverlay } from "./AnnouncementOverlay";
import {
  isRewindAvailable, isRewindPromptSeason, REWIND_ID, rewindThroughDate,
  type RewindHistory,
} from "./social/annualRewind";
import { isAnnouncementDismissedLocally, persistAnnouncementDismissal } from "./social/announcements";
import { ToastFeedback, WorkoutDetailOverlay } from "./design-system";
import { IntegrateWorkoutSheet } from "./IntegrateWorkoutSheet";
import { HealthKitImportSheet } from "./workout/HealthKitImportSheet";
import { preloadImage } from "./design-system/imageCache";
import { BottomNav, type ScreenKey } from "./BottomNav";
import { CreateHubSheet } from "./CreateHubSheet";
import { WebWorkoutScreen } from "./screens/WebWorkoutScreen";
import { hasStoredWorkoutSession } from "./workout/workoutSession";
import { CheckInScreen } from "./screens/CheckInScreen";
import { FeedScreen } from "./screens/FeedScreen";
import { SearchSheetProvider } from "./SearchSheetContext";
import {
  buildMonthlyRecap,
  getRecapPeriodKey,
  type RecapPeriod,
} from "./social/monthlyRecap";
import {
  getAchievementCompositeId,
  getAllAchievements,
  type Achievement,
} from "./social/achievements";
import {
  loadMonthlyChallenges,
  recomputeChallengeProgress,
  syncChallengeProgress,
  type MonthlyChallengeData,
} from "./social/monthlyChallenges";
import { backfillUserAchievements } from "./social/achievementsStats";
import {
  loadUncelebratedAchievementIds,
  markAchievementCelebrated,
  markAllAchievementsCelebrated,
  resolveAchievementsByCompositeIds,
} from "./social/achievementsCelebration";
import { getLikesOverlayUsers } from "./social/likes";
import { getRecentPostLocations } from "./social/locationSearch";
import type {
  ComposerActivityContext,
  EnrichedActivity,
  EnrichedCheckin,
  EnrichedPost,
  EnrichedUser,
  MergeableActivity,
  SocialBundle,
  WebActivityInput,
  WorkoutDetail,
} from "./social/types";
import {
  getAdjacentStoryId,
  getNewestUnseenStoryId,
  getStoryPlaybackMode,
  type StoryPlaybackMode,
} from "./social/stories";
import { useViewerLocation } from "./social/useViewerLocation";
import {
  attachCapacitorKeyboardListeners,
  type KeyboardPluginLike,
} from "./keyboardDetection";
import {
  normalizePushNavigationTarget,
  type PushNavigationTarget,
} from "./native/pushDeepLinks";
import { usePlatformCapabilities } from "./native/platformCapabilities";
import { useAndroidBackButton } from "./native/useAndroidBackButton";
import { markPerf, measurePerf } from "./performance";

const ChatScreen = dynamic(
  () => import("./screens/ChatScreen").then((module) => module.ChatScreen),
  { ssr: false },
);
const YearRewind = dynamic(
  () => import("./YearRewind").then((module) => module.YearRewind),
  { ssr: false },
);
const PostScreen = dynamic(
  () => import("./screens/PostScreen").then((module) => module.PostScreen),
  { ssr: false },
);
const ProfileScreen = dynamic(
  () =>
    import("./screens/ProfileScreen").then((module) => module.ProfileScreen),
  { ssr: false },
);
const StoryViewer = dynamic(
  () =>
    import("./design-system/StoryViewer").then((module) => module.StoryViewer),
  { ssr: false },
);
const AdminPanelSheet = dynamic(
  () => import("./AdminPanelSheet").then((module) => module.AdminPanelSheet),
  { ssr: false },
);
const UserSearchSheet = dynamic(
  () => import("./UserSearchSheet").then((module) => module.UserSearchSheet),
  { ssr: false },
);
const ProfileSheet = dynamic(
  () => import("./ProfileSheet").then((module) => module.ProfileSheet),
  { ssr: false },
);
const EditProfileSheet = dynamic(
  () => import("./EditProfileSheet").then((module) => module.EditProfileSheet),
  { ssr: false },
);
const TrainerProfileForm = dynamic(
  () =>
    import("./trainer/TrainerProfileForm").then(
      (module) => module.TrainerProfileForm,
    ),
  { ssr: false },
);
const TrainerWorkspaceSheet = dynamic(
  () =>
    import("./trainer/TrainerWorkspaceSheet").then(
      (module) => module.TrainerWorkspaceSheet,
    ),
  { ssr: false },
);
const TRAINER_PROFILES_ENABLED =
  process.env.NEXT_PUBLIC_TRAINER_PROFILES_ENABLED === "true";
const EditPostSheet = dynamic(
  () => import("./EditPostSheet").then((module) => module.EditPostSheet),
  { ssr: false },
);
const MonthlyRecapSheet = dynamic(
  () =>
    import("./MonthlyRecapSheet").then((module) => module.MonthlyRecapSheet),
  { ssr: false },
);
const AchievementsSheet = dynamic(
  () =>
    import("./AchievementsSheet").then((module) => module.AchievementsSheet),
  { ssr: false },
);
const RecapCoverPickerSheet = dynamic(
  () =>
    import("./RecapCoverPickerSheet").then(
      (module) => module.RecapCoverPickerSheet,
    ),
  { ssr: false },
);
const RecapPeriodPickerSheet = dynamic(
  () =>
    import("./RecapPeriodPickerSheet").then(
      (module) => module.RecapPeriodPickerSheet,
    ),
  { ssr: false },
);
const PostDetailOverlay = dynamic(
  () =>
    import("./PostDetailOverlay").then((module) => module.PostDetailOverlay),
  { ssr: false },
);
const AchievementDetailOverlay = dynamic(
  () =>
    import("./AchievementDetailOverlay").then(
      (module) => module.AchievementDetailOverlay,
    ),
  { ssr: false },
);
const AchievementCelebrationOverlay = dynamic(
  () =>
    import("./AchievementCelebrationOverlay").then(
      (module) => module.AchievementCelebrationOverlay,
    ),
  { ssr: false },
);
const NotificationsSheet = dynamic(
  () =>
    import("./NotificationsSheet").then((module) => module.NotificationsSheet),
  { ssr: false },
);
const ConfirmSheet = dynamic(
  () => import("./ConfirmSheet").then((module) => module.ConfirmSheet),
  { ssr: false },
);
const PostMenuSheet = dynamic(
  () => import("./PostMenuSheet").then((module) => module.PostMenuSheet),
  { ssr: false },
);
const CommentsBottomSheet = dynamic(
  () =>
    import("./CommentsBottomSheet").then(
      (module) => module.CommentsBottomSheet,
    ),
  { ssr: false },
);
const LikesOverlay = dynamic(
  () => import("./LikesOverlay").then((module) => module.LikesOverlay),
  { ssr: false },
);
const FollowListOverlay = dynamic(
  () =>
    import("./FollowListOverlay").then((module) => module.FollowListOverlay),
  { ssr: false },
);
const MyCircleSheet = dynamic(
  () => import("./MyCircleSheet").then((module) => module.MyCircleSheet),
  { ssr: false },
);
const AccountSettingsSheet = dynamic(
  () =>
    import("./AccountSettingsSheet").then(
      (module) => module.AccountSettingsSheet,
    ),
  { ssr: false },
);

const NO_SCREEN_SWIPE_SELECTOR =
  "button,a,input,textarea,select,video,[contenteditable='true'],[data-gc-no-screen-swipe]";
const NO_PULL_REFRESH_SELECTOR =
  "input,textarea,select,video,[contenteditable='true'],[data-gc-no-pull-refresh]";
const NO_TAB_SWIPE_SELECTOR = "[data-gc-no-tab-swipe]";
const SCREEN_SWIPE_THRESHOLD = 132;
const SCREEN_SWIPE_MAX_VERTICAL = 34;
const SCREEN_SWIPE_DOMINANCE = 2.15;
const PULL_REFRESH_THRESHOLD = 72;

type GymCirclePreviewProps = {
  social: SocialBundle;
  isDemo?: boolean;
  onUploadImage?: (
    file: File,
    onProgress?: (progress: MediaUploadProgress) => void,
  ) => Promise<
    | string
    | {
        imageUrl: string;
        thumbnailUrl?: string | null;
        posterUrl?: string | null;
        mediaWidth?: number | null;
        mediaHeight?: number | null;
        mediaDurationSeconds?: number | null;
        blurDataUrl?: string | null;
      }
  >;
  onUploadChatImage?: (file: File) => Promise<string>;
  onUploadAvatar?: (file: File) => Promise<string>;
};

export function GymCirclePreview({
  social,
  isDemo = false,
  onUploadImage,
  onUploadChatImage,
  onUploadAvatar,
}: GymCirclePreviewProps) {
  const { i18n, t } = useTranslation();
  const platformCapabilities = usePlatformCapabilities();
  // Sprint 4.5: services.push é o PushService de core/hooks, usado pelo
  // toggle de push notifications no AccountSettingsSheet.
  const services = useGymCircleServices();
  const [activeScreen, setActiveScreen] = useState<ScreenKey>("feed");
  // "Registrar treino": quando setado (YYYY-MM-DD), o composer abre travado
  // nessa data (post retroativo). null = post normal de hoje.
  const [composerWorkoutDate, setComposerWorkoutDate] = useState<string | null>(
    null,
  );
  // Rastreio de treino (Fase 1): hub do "+" + treino cronometrado do web.
  // composerActivity = treino recém-encerrado dentro do composer (encerrar →
  // legenda/local → post no feed, mesmo sem foto — capa de stats gerada).
  const [createHubOpen, setCreateHubOpen] = useState(false);
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [workoutSessionActive, setWorkoutSessionActive] = useState(() =>
    hasStoredWorkoutSession(social.currentUser.id),
  );
  const [composerActivity, setComposerActivity] =
    useState<ComposerActivityContext | null>(null);
  // Detalhes do treino (estilo Apple Atividades) — tocar nos stats da entrada
  // OU no header de um post promovido de treino (ambos viram WorkoutDetail).
  const [detailWorkout, setDetailWorkout] = useState<WorkoutDetail | null>(
    null,
  );
  // "Integrar treino": juntar um treino do mesmo dia ao post do menu.
  const [integratePostId, setIntegratePostId] = useState<string | null>(null);
  const [integrateWorkoutDate, setIntegrateWorkoutDate] = useState<
    string | null
  >(null);
  const [integrateHealthOpen, setIntegrateHealthOpen] = useState(false);
  const [mergeableActivities, setMergeableActivities] = useState<
    MergeableActivity[]
  >([]);
  const [integratedActivities, setIntegratedActivities] = useState<
    MergeableActivity[]
  >([]);
  const [mergeableLoading, setMergeableLoading] = useState(false);
  const [integratingId, setIntegratingId] = useState<string | null>(null);
  const [integrateError, setIntegrateError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [storyPlaybackMode, setStoryPlaybackMode] =
    useState<StoryPlaybackMode | null>(null);
  const [profileOpenId, setProfileOpenId] = useState<string | null>(null);
  // Sprint 3.5.3: MyCircleSheet pode ser aberto pro próprio user OU pra
  // outro user via tap nos rings do ProfileIdentity. Guardamos o id.
  const [myCircleUserId, setMyCircleUserId] = useState<string | null>(null);
  // Sprint 5.4 — controla o BadgesSheet (página dedicada).
  // Aberto via tap em "Ver todos →" no MyCircleSheet ou em qualquer
  // badge do grid. Não tem dependência de userId — sempre mostra os
  // badges do user dono do MyCircle atualmente aberto.
  const [badgesSheetOpen, setBadgesSheetOpen] = useState(false);
  // Sprint 5.5b — picker pra escolher a foto de capa do recap mensal.
  // Abre via botão "Trocar foto" dentro do MonthlyRecapSheet. Quando user
  // escolhe um post, social.actions.setMonthlyRecapCover persiste em DB.
  const [recapCoverPickerOpen, setRecapCoverPickerOpen] = useState(false);
  // Sprint 5.10 — picker pra escolher qual período do recap (mês ou ano).
  // Default `null` = mês corrente (back-compat). Quando user escolhe um
  // período no picker, `buildMonthlyRecap` é re-executado com aquele period
  // e o sheet abre com os dados certos.
  const [recapPeriodPickerOpen, setRecapPeriodPickerOpen] = useState(false);
  const [recapPeriod, setRecapPeriod] = useState<RecapPeriod | null>(null);
  // Sprint 7.5.6 — desafios mensais do período corrente. Carregados via
  // loadMonthlyChallenges no boot (effect abaixo). Sync de progresso roda
  // sempre que workoutDays mudam. Loading inicial: array vazio (card some).
  const [monthlyChallenges, setMonthlyChallenges] = useState<
    MonthlyChallengeData[]
  >([]);
  const [monthlyChallengesByUser, setMonthlyChallengesByUser] = useState<
    Record<string, MonthlyChallengeData[]>
  >({});
  const [editOpen, setEditOpen] = useState(false);
  const [trainerProfileOpen, setTrainerProfileOpen] = useState(false);
  const [trainerProfileRefreshKey, setTrainerProfileRefreshKey] = useState(0);
  const [trainerWorkspaceOpen, setTrainerWorkspaceOpen] = useState(false);
  const [trainerWorkspaceRefreshKey, setTrainerWorkspaceRefreshKey] =
    useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Sprint 4.5: estado do toggle de push notifications (localStorage-backed
  // pra sobreviver entre sessões sem precisar de schema change no DB).
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("gc-push-enabled") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const handlePushEnabledChange = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled?: unknown }>).detail
        ?.enabled;
      if (typeof enabled === "boolean") setPushEnabled(enabled);
    };
    window.addEventListener(
      "gymcircle:push-enabled-change",
      handlePushEnabledChange,
    );
    return () => {
      window.removeEventListener(
        "gymcircle:push-enabled-change",
        handlePushEnabledChange,
      );
    };
  }, []);
  const [monthlyRecapOpen, setMonthlyRecapOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [openRewindFor, setOpenRewindFor] = useState<string | null>(null);
  const [dismissedRewindFor, setDismissedRewindFor] = useState<string | null>(null);
  const [postMenuId, setPostMenuId] = useState<string | null>(null);
  const [entryMenuTarget, setEntryMenuTarget] = useState<{
    kind: "checkin" | "activity";
    id: string;
  } | null>(null);
  const [editPostId, setEditPostId] = useState<string | null>(null);
  const [editCheckinId, setEditCheckinId] = useState<string | null>(null);
  const [checkinTargetGymId, setCheckinTargetGymId] = useState<string | null>(
    null,
  );
  const [postDetailId, setPostDetailId] = useState<string | null>(null);
  // Sprint 5.11 — estado separado pro overlay full-screen do post (estilo
  // Instagram quando user tapa em foto do grid). `postDetailId` continua
  // sendo só pro CommentsBottomSheet (tap no ícone 💬 do feed).
  const [postDetailFullId, setPostDetailFullId] = useState<string | null>(null);
  // Status do carregamento dos comentários do sheet (loading/erro/ok) — antes o
  // fetch era fire-and-forget e a falha virava "nenhum comentário" silencioso.
  const [commentsStatus, setCommentsStatus] = useState<
    "ready" | "loading" | "error"
  >("ready");
  // Sprint 7.5.2 — overlay full-screen Apple Fitness style. Aberto via
  // tap em qualquer achievement (MyCircle highlight, BadgesSheet, Profile
  // featured). Stats (earnedAt, count, rarity) ficam null por enquanto —
  // sub-fase futura wires user_achievements queries.
  const [achievementDetail, setAchievementDetail] =
    useState<Achievement | null>(null);
  // Sprint 7.5.11 — queue de achievements ainda não celebrados. Carregado
  // no boot via loadUncelebratedAchievementIds. Quando user dismiss um,
  // marca celebrated + avança índice. "Pular tudo" zera queue + marca
  // todos celebrated em batch.
  const [celebrationQueue, setCelebrationQueue] = useState<Achievement[]>([]);
  const [celebrationIndex, setCelebrationIndex] = useState(0);
  const [likesPostId, setLikesPostId] = useState<string | null>(null);
  const [followListOverlay, setFollowListOverlay] = useState<{
    kind: "followers" | "following";
    loading: boolean;
    users: EnrichedUser[];
  } | null>(null);
  const [chatTargetUserId, setChatTargetUserId] = useState<string | null>(null);
  // Sheet de confirmação genérico — substitui window.confirm em ações
  // destrutivas. `intent` decide qual handler dispara no botão "Confirmar".
  const [confirmIntent, setConfirmIntent] = useState<
    | { kind: "delete-post"; postId: string }
    | { kind: "delete-checkin"; checkinId: string }
    | { kind: "delete-activity"; activityId: string }
    | { kind: "delete-account" }
    | { kind: "sign-out" }
    | { kind: "suspend-account" }
    | { kind: "restore-streak" }
    | null
  >(null);
  const [restorePromptDismissedKey, setRestorePromptDismissedKey] = useState<
    string | null
  >(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [chatThreadOpen, setChatThreadOpen] = useState(false);
  // scrollState dirige a visibilidade direcional do chrome durante scroll do feed:
  //   "top"   → topo (scrollY <= 12): header E footer visíveis.
  //   "down"  → rolando pra baixo (delta>6): esconde HEADER, mantém footer pro
  //             usuário continuar navegando entre tabs durante leitura profunda.
  //   "up"    → rolando pra cima (delta<-8): mantém HEADER, esconde FOOTER
  //             (clean experience ao voltar pro topo).
  const [scrollState, setScrollState] = useState<"top" | "down" | "up">("top");
  const viewerLocation = useViewerLocation();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastScrollTopRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchLastYRef = useRef<number | null>(null);
  const touchLastXRef = useRef<number | null>(null);
  const touchStartScreenRef = useRef<ScreenKey>("feed");
  const touchIgnoreScreenSwipeRef = useRef(false);
  const touchIgnorePullRefreshRef = useRef(false);
  const touchPullingToRefreshRef = useRef(false);
  const touchPullDistanceRef = useRef(0);
  const screenOrder: ScreenKey[] = useMemo(
    () => ["feed", "chat", "post", "checkin", "profile"],
    [],
  );
  const refreshChatAction = social.actions.refreshChat;
  const refreshPostDetailsAction = social.actions.refreshPostDetails;

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_PERF_DEBUG === "true") {
      console.info("[GymCircleBoot] feed mounted");
    }
    measurePerf("app_boot_ms", "app_boot_start", "app_boot_end");
  }, []);

  // Sprint 7.5.6 — carrega desafios do mês + recomputa progress baseado
  // em workoutDays atuais. Sprint 7.5.10: também passa posts do mês pra
  // suportar goal_kinds workout_type_specific / group_workouts /
  // distinct_types. Effect MOVIDO pra depois da declaração de
  // currentUserPosts (busca o bloco abaixo) — back-compat.

  useEffect(() => {
    if (activeScreen !== "chat") return;
    void refreshChatAction?.();
  }, [activeScreen, refreshChatAction]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0, top: 0 });
    lastScrollTopRef.current = 0;
  }, [activeScreen]);

  const allUsers = useMemo<EnrichedUser[]>(() => {
    const fromUsers = social.users
      ? (Object.values(social.users) as EnrichedUser[])
      : [];
    if (fromUsers.length > 0) return fromUsers;
    const seen = new Set<string>();
    const out: EnrichedUser[] = [social.currentUser];
    seen.add(social.currentUser.id);
    for (const u of social.suggestedUsers) {
      if (!seen.has(u.id)) {
        seen.add(u.id);
        out.push(u);
      }
    }
    return out;
  }, [social.users, social.currentUser, social.suggestedUsers]);

  const followedUsers = useMemo(
    () =>
      allUsers.filter(
        (user) =>
          user.id !== social.currentUser.id &&
          (user.followStatus === "accepted" || user.isFollowing),
      ),
    [allUsers, social.currentUser.id],
  );

  const usersById = useMemo<Record<string, EnrichedUser>>(() => {
    const record: Record<string, EnrichedUser> = {};
    for (const u of allUsers) record[u.id] = u;
    return record;
  }, [allUsers]);

  const usersByUsername = useMemo(() => {
    const record = new Map<string, EnrichedUser>();
    for (const u of allUsers) record.set(u.username.toLowerCase(), u);
    return record;
  }, [allUsers]);

  const resolveUser = useCallback(
    (username: string) => usersByUsername.get(username.toLowerCase()),
    [usersByUsername],
  );

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const openProfile = useCallback(
    async (userId: string) => {
    markPerf("profile_open_start");
    // Sprint 9.5.1 — bridge híbrido pra OtherProfileView nativo.
    // Mesma flag NEXT_PUBLIC_USE_NATIVE_MYCIRCLE controla as 4 surfaces.
    if (
      process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true" &&
      userId !== social.currentUser.id // próprio perfil continua web (ProfileScreen)
    ) {
      try {
          const { GymCircleNativeBridge } =
            await import("./native/GymCircleNativeBridge");
        if (await GymCircleNativeBridge.isAvailable()) {
          await GymCircleNativeBridge.presentOtherProfile({
            targetUserId: userId,
            currentUserId: social.currentUser.id,
          });
          return;
        }
      } catch (err) {
        console.warn(
          "[OtherProfile] native bridge unavailable, falling back to web:",
          err,
        );
      }
    }
    void social.actions.refreshProfilePosts?.(userId);
    setProfileOpenId(userId);
    window.requestAnimationFrame(() => {
        measurePerf(
          "profile_open_ms",
          "profile_open_start",
          "profile_open_end",
        );
    });
    },
    [social.actions, social.currentUser.id],
  );
  const closeProfile = useCallback(() => setProfileOpenId(null), []);
  // Sprint 3.5.3: handlers do MyCircleSheet.
  // Desestrutura as actions usadas pelos efeitos/callbacks do My Circle para
  // que o objeto `social.actions` (recriado por merges do bundle) não vire uma
  // dependência instável e reabra o ciclo de render.
  const refreshProfilePostsForMyCircle = social.actions.refreshProfilePosts;
  const ensureProfilePostsForMyCircleMonth =
    social.actions.ensureProfilePostsForMonth;
  // Sprint 8.1: estratégia híbrida — quando flag `NEXT_PUBLIC_USE_NATIVE_MYCIRCLE`
  // ativada E o bridge nativo está disponível (iOS + Capacitor + plugin
  // registrado), apresenta MyCircleView SwiftUI nativa em vez do web sheet.
  // Sem nada disponível: fallback transparente pro path web atual.
  const openMyCircle = useCallback(
    async (userId: string) => {
      if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true") {
        try {
          const { GymCircleNativeBridge } =
            await import("./native/GymCircleNativeBridge");
          if (await GymCircleNativeBridge.isAvailable()) {
            const isOwn = userId === social.currentUser.id;
            await GymCircleNativeBridge.presentMyCircleNative({
              userId,
              isOwn,
            });
            return;
          }
        } catch (err) {
          // Plugin não disponível ou falhou — cai pro web sheet
          console.warn(
            "[MyCircle] native bridge unavailable, falling back to web:",
            err,
          );
        }
      }
      // Fix calendário — garante os posts do user-alvo hidratados (mini-
      // fotos + tap), sem depender da janela do feed nem de ter passado
      // pelo ProfileSheet antes. Fire-and-forget: sheet abre na hora e as
      // fotos entram quando o merge chegar.
      void refreshProfilePostsForMyCircle?.(userId);
      setMyCircleUserId(userId);
    },
    [refreshProfilePostsForMyCircle, social.currentUser.id],
  );
  const closeMyCircle = useCallback(() => setMyCircleUserId(null), []);
  // "Registrar treino": tap num dia treinado sem post no calendário do próprio
  // user → fecha o MyCircle e abre o composer travado naquela data.
  const registerWorkoutForDay = useCallback((dateKey: string) => {
      setComposerWorkoutDate(dateKey);
      setMyCircleUserId(null);
      setActiveScreen("post");
  }, []);
  const handleMyCircleVisibleMonthChange = useCallback(
    (monthKey: string) => {
      if (!myCircleUserId) return;
      void ensureProfilePostsForMyCircleMonth?.(myCircleUserId, monthKey);
    },
    [ensureProfilePostsForMyCircleMonth, myCircleUserId],
  );
  // Sprint 8.11.4 — bridge híbrido pra AchievementDetailOverlay. Wrappa o
  // setter web setAchievementDetail. Quando a flag `NEXT_PUBLIC_USE_NATIVE_MYCIRCLE`
  // está ativa E o plugin nativo está disponível, abre a tela SwiftUI nativa
  // (AchievementDetailView). Fallback transparente pro overlay web atual.
  const openAchievementDetailHybrid = useCallback(
    async (achievement: Achievement) => {
      if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true") {
        try {
          const { GymCircleNativeBridge } =
            await import("./native/GymCircleNativeBridge");
          if (await GymCircleNativeBridge.isAvailable()) {
            await GymCircleNativeBridge.presentAchievementDetail({
              userId: social.currentUser.id,
              compositeId: getAchievementCompositeId(achievement),
            });
            return;
          }
        } catch (err) {
          console.warn(
            "[AchievementDetail] native bridge unavailable, falling back to web:",
            err,
          );
        }
      }
      setAchievementDetail(achievement);
    },
    [social.currentUser.id],
  );
  // Sprint 8.11.4 — bridge híbrido pra AchievementsSheet (Hall da Fama).
  // Substitui openBadges nos call sites que devem abrir o hub completo.
  const openBadges = useCallback(async () => {
    const targetUserId = myCircleUserId ?? social.currentUser.id;
    if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true") {
      try {
        const { GymCircleNativeBridge } =
          await import("./native/GymCircleNativeBridge");
        if (await GymCircleNativeBridge.isAvailable()) {
          await GymCircleNativeBridge.presentAchievementsHub({
            userId: targetUserId,
          });
          return;
        }
      } catch (err) {
        console.warn(
          "[AchievementsHub] native bridge unavailable, falling back to web:",
          err,
        );
      }
    }
    setBadgesSheetOpen(true);
  }, [myCircleUserId, social.currentUser.id]);
  const closeBadges = useCallback(() => setBadgesSheetOpen(false), []);
  const openRecapCoverPicker = useCallback(
    () => setRecapCoverPickerOpen(true),
    [],
  );
  const closeRecapCoverPicker = useCallback(
    () => setRecapCoverPickerOpen(false),
    [],
  );
  const openChatWithUser = useCallback((userId: string) => {
    setProfileOpenId(null);
    setChatTargetUserId(userId);
    setActiveScreen("chat");
  }, []);
  // Sprint 9.5.1 — bridge híbrido pra MonthlyRecapSheet nativo.
  // monthKey opcional — quando ausente bridge usa mês corrente.
  const openMonthlyRecapHybrid = useCallback(
    async (monthKey?: string) => {
      if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true") {
        try {
          const { GymCircleNativeBridge } =
            await import("./native/GymCircleNativeBridge");
          if (await GymCircleNativeBridge.isAvailable()) {
            await GymCircleNativeBridge.presentMonthlyRecap({
              userId: social.currentUser.id,
              ...(monthKey ? { monthKey } : {}),
            });
            return;
          }
        } catch (err) {
          console.warn(
            "[MonthlyRecap] native bridge unavailable, falling back to web:",
            err,
          );
        }
      }
      setMonthlyRecapOpen(true);
    },
    [social.currentUser.id],
  );
  // Sprint 9.5.1 — bridge híbrido pra EditProfileSheet nativo. Sob flag
  // NEXT_PUBLIC_USE_NATIVE_MYCIRCLE + isAvailable, apresenta a SwiftUI
  // sheet via presentEditProfile. Fallback web transparente.
  const openEditProfile = useCallback(async () => {
    if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE === "true") {
      try {
        const { GymCircleNativeBridge } =
          await import("./native/GymCircleNativeBridge");
        if (await GymCircleNativeBridge.isAvailable()) {
          await GymCircleNativeBridge.presentEditProfile({
            userId: social.currentUser.id,
          });
          return;
        }
      } catch (err) {
        console.warn(
          "[EditProfile] native bridge unavailable, falling back to web:",
          err,
        );
      }
    }
    setEditOpen(true);
  }, [social.currentUser.id]);
  const closeEditProfile = useCallback(() => setEditOpen(false), []);
  const openNotifications = useCallback(() => setNotificationsOpen(true), []);
  const closeNotifications = useCallback(() => setNotificationsOpen(false), []);
  const openAdmin = useCallback(() => setAdminOpen(true), []);
  const closeAdmin = useCallback(() => setAdminOpen(false), []);

  const editPost = social.actions.editPost;
  const promoteCheckin = social.actions.promoteCheckin;
  const deletePost = social.actions.deletePost;
  const deleteCheckin = social.actions.deleteCheckin;
  const deleteActivity = social.actions.deleteActivity;
  const canManageOwnPost = Boolean(editPost && deletePost);

  const openPostMenu = useCallback((postId: string) => {
      setPostMenuId(postId);
  }, []);
  const closePostMenu = useCallback(() => setPostMenuId(null), []);
  const openCheckinMenu = useCallback((checkinId: string) => {
    setEntryMenuTarget({ kind: "checkin", id: checkinId });
  }, []);
  const openActivityMenu = useCallback((activityId: string) => {
    setEntryMenuTarget({ kind: "activity", id: activityId });
  }, []);
  const closeEntryMenu = useCallback(() => setEntryMenuTarget(null), []);
  const closeEditPost = useCallback(() => {
    setEditPostId(null);
    setEditCheckinId(null);
  }, []);
  const openEditCheckin = useCallback((checkinId: string) => {
    setEditCheckinId(checkinId);
  }, []);
  const openActivityComposer = useCallback((activity: EnrichedActivity) => {
    setComposerActivity({
      id: activity.id,
      activityType:
        activity.activityType as ComposerActivityContext["activityType"],
      elapsedS: activity.elapsedS,
      movingS: activity.movingS,
      distanceM: activity.distanceM,
      elevationGainM: activity.elevationGainM,
      route: activity.route,
      workoutDate: activity.workoutDate,
      caption: activity.caption,
      workoutTypes: activity.workoutTypes,
      gymId: activity.gymId,
      locationName: activity.locationName ?? activity.gymName,
      locationLatitude: activity.locationLatitude,
      locationLongitude: activity.locationLongitude,
    });
    setComposerWorkoutDate(null);
    setScrollState("top");
    setActiveScreen("post");
  }, []);
  const openPostDetail = useCallback(
    (postId: string) => {
      setPostDetailId(postId);
      // Loading/erro reais: antes era `void ...` (falha silenciosa → lista vazia).
      setCommentsStatus("loading");
      void (refreshPostDetailsAction?.(postId) ?? Promise.resolve())
        .then(() => setCommentsStatus("ready"))
        .catch(() => setCommentsStatus("error"));
    },
    [refreshPostDetailsAction],
  );
  const closePostDetail = useCallback(() => setPostDetailId(null), []);
  // Sprint 5.11 — abre overlay full-screen do post (estilo Instagram).
  // Usado em grids: ProfileScreen, ProfileSheet, MyCircleSheet calendar.
  // Dentro do overlay, user pode tocar em "Comentários" → abre o sheet
  // de comentários por cima (compartilha `openPostDetail` clássico).
  const openPostDetailFull = useCallback(
    (postId: string) => {
      setPostDetailFullId(postId);
      void refreshPostDetailsAction?.(postId);
    },
    [refreshPostDetailsAction],
  );
  const closePostDetailFull = useCallback(() => setPostDetailFullId(null), []);

  const openPushTarget = useCallback(
    (target: PushNavigationTarget | null) => {
      if (!target) {
        setActiveScreen("feed");
        return;
      }
      if (target.notifications) {
        setNotificationsOpen(true);
        return;
      }
      if (target.openWorkout) {
        setCreateHubOpen(false);
        setWorkoutOpen(true);
        return;
      }
      if (target.openCreate) {
        setCreateHubOpen(true);
        return;
      }
      if (target.postId) {
        setActiveScreen("feed");
        openPostDetailFull(target.postId);
        if (target.comments) openPostDetail(target.postId);
        return;
      }
      if (target.screen) {
        setActiveScreen(target.screen);
      }
    },
    [openPostDetail, openPostDetailFull],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    let initialNavigationTimer: number | null = null;

    const initial = normalizePushNavigationTarget(window.location.href);
    if (initial) {
      initialNavigationTimer = window.setTimeout(
        () => openPushTarget(initial),
        0,
      );
      window.history.replaceState(null, "", window.location.pathname);
    }

    const handlePushAction = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | {
            target?: PushNavigationTarget | null;
            data?: Record<string, unknown>;
          }
        | undefined;
      openPushTarget(
        detail?.target ?? normalizePushNavigationTarget(detail?.data ?? null),
      );
    };

    window.addEventListener("gymcircle:push-action", handlePushAction);
    return () => {
      if (initialNavigationTimer !== null) {
        window.clearTimeout(initialNavigationTimer);
      }
      window.removeEventListener("gymcircle:push-action", handlePushAction);
    };
  }, [openPushTarget]);

  const openLikes = useCallback(
    (postId: string) => {
      setLikesPostId(postId);
      void refreshPostDetailsAction?.(postId);
    },
    [refreshPostDetailsAction],
  );
  const closeLikes = useCallback(() => setLikesPostId(null), []);
  const closeFollowListOverlay = useCallback(
    () => setFollowListOverlay(null),
    [],
  );
  const openFollowListOverlay = useCallback(
    async (kind: "followers" | "following") => {
      setFollowListOverlay({ kind, loading: true, users: [] });
      try {
        const users =
          (await social.actions.listFollowUsers?.(
            social.currentUser.id,
            kind,
          )) ?? [];
        setFollowListOverlay({ kind, loading: false, users });
      } catch {
        setFollowListOverlay({ kind, loading: false, users: [] });
      }
    },
    [social.actions, social.currentUser.id],
  );
  const toggleFollowFromFollowList = useCallback(
    async (userId: string) => {
      const result = await social.actions.toggleFollow(userId);
      const followStatus =
        result && typeof result === "object" && "followStatus" in result
          ? result.followStatus
          : "none";
      setFollowListOverlay((current) =>
        current
          ? {
              ...current,
              users: current.users.map((user) =>
                user.id === userId
                  ? {
                      ...user,
                      followStatus,
                      isFollowing: followStatus === "accepted",
                    }
                  : user,
              ),
            }
          : current,
      );
      return { followStatus };
    },
    [social.actions],
  );

  const handleStartEditPost = useCallback(() => {
    if (!postMenuId) return;
    setEditPostId(postMenuId);
    setPostMenuId(null);
  }, [postMenuId]);

  const openEditPost = useCallback((postId: string) => {
    setEditPostId(postId);
    setPostMenuId(null);
  }, []);

  const handleConfirmDeletePost = useCallback(() => {
    if (!postMenuId || !deletePost) return;
    setConfirmIntent({ kind: "delete-post", postId: postMenuId });
    setPostMenuId(null);
  }, [postMenuId, deletePost]);

  const editPostTarget: EnrichedPost | null = useMemo(() => {
    if (!editPostId) return null;
    return (
      (social.profilePosts ?? social.feedPosts).find(
        (p) => p.id === editPostId,
      ) ?? null
    );
  }, [editPostId, social.feedPosts, social.profilePosts]);
  const editCheckinTarget = useMemo(() => {
    if (!editCheckinId) return null;
    return (
      social.feedCheckins?.find((checkin) => checkin.id === editCheckinId) ??
      null
    );
  }, [editCheckinId, social.feedCheckins]);
  const postMenuTarget: EnrichedPost | null = useMemo(() => {
    if (!postMenuId) return null;
    return (
      (social.profilePosts ?? social.feedPosts).find(
        (p) => p.id === postMenuId,
      ) ?? null
    );
  }, [postMenuId, social.feedPosts, social.profilePosts]);

  // "Integrar treino": abre o picker com os treinos do dia do post.
  const openIntegrateWorkout = useCallback(() => {
    const target = postMenuTarget;
    setPostMenuId(null);
    if (!target) return;
    setIntegratePostId(target.id);
    setIntegrateWorkoutDate(target.workoutDate);
    setIntegrateHealthOpen(false);
    setMergeableActivities([]);
    setIntegratedActivities([]);
    setIntegrateError(null);
    setMergeableLoading(true);
    void (async () => {
      try {
        const [available, integrated] = await Promise.all([
          social.actions.fetchMergeableActivities?.(target.workoutDate) ??
            Promise.resolve([]),
          social.actions.fetchIntegratedActivities?.(target.id) ??
            Promise.resolve([]),
        ]);
        setMergeableActivities(available);
        setIntegratedActivities(integrated);
      } catch {
        setIntegrateError(t("integrateWorkout.error"));
      } finally {
        setMergeableLoading(false);
      }
    })();
  }, [postMenuTarget, social.actions, t]);

  const handleIntegrateSelect = useCallback(
    (activityId: string) => {
      const postId = integratePostId;
      if (!postId) return;
      setIntegrateError(null);
      setIntegratingId(activityId);
      void (async () => {
        try {
          await social.actions.integrateWorkoutIntoPost?.(postId, activityId);
          const integrated = mergeableActivities.find(
            (activity) => activity.id === activityId,
          );
          setMergeableActivities((current) =>
            current.filter((activity) => activity.id !== activityId),
          );
          if (integrated) {
            setIntegratedActivities((current) =>
              current.some((activity) => activity.id === integrated.id)
                ? current
                : [...current, integrated],
            );
          }
        } catch {
          setIntegrateError(t("integrateWorkout.error"));
        } finally {
          setIntegratingId(null);
        }
      })();
    },
    [integratePostId, mergeableActivities, social.actions, t],
  );

  const handleImportedHealthWorkout = useCallback(
    async (activity: { id: string }) => {
      const postId = integratePostId;
      const integrate = social.actions.integrateWorkoutIntoPost;
      if (!postId || !integrate) {
        throw new Error("Workout integration is unavailable");
      }
      setIntegrateError(null);
      try {
        await integrate(postId, activity.id);
        setIntegrateHealthOpen(false);
        if (integrateWorkoutDate) {
          try {
            const [available, integrated] = await Promise.all([
              social.actions.fetchMergeableActivities?.(integrateWorkoutDate) ??
                Promise.resolve([]),
              social.actions.fetchIntegratedActivities?.(postId) ??
                Promise.resolve([]),
            ]);
            setMergeableActivities(available);
            setIntegratedActivities(integrated);
          } catch {
            setIntegrateError(t("integrateWorkout.error"));
          }
        }
      } catch (error) {
        if (integrateWorkoutDate) {
          const list =
            (await social.actions.fetchMergeableActivities?.(
              integrateWorkoutDate,
            )) ?? [];
          setMergeableActivities(list);
        }
        throw error;
      }
    },
    [integratePostId, integrateWorkoutDate, social.actions, t],
  );

  const importHealthWorkout = useCallback(
    (input: WebActivityInput) => {
      if (social.actions.finishWebActivity) {
        return social.actions.finishWebActivity(input);
      }
      return Promise.resolve({
        id: `demo-${Date.now()}`,
        workoutDate: input.endedAt.slice(0, 10),
        elapsedS: input.elapsedS,
      });
    },
    [social.actions],
  );
  const entryMenuCheckin: EnrichedCheckin | null = useMemo(() => {
    if (entryMenuTarget?.kind !== "checkin") return null;
    return (
      social.feedCheckins?.find(
        (checkin) => checkin.id === entryMenuTarget.id,
      ) ?? null
    );
  }, [entryMenuTarget, social.feedCheckins]);
  const entryMenuActivity: EnrichedActivity | null = useMemo(() => {
    if (entryMenuTarget?.kind !== "activity") return null;
    return (
      social.feedActivities?.find(
        (activity) => activity.id === entryMenuTarget.id,
      ) ?? null
    );
  }, [entryMenuTarget, social.feedActivities]);

  const handleStartEditEntry = useCallback(() => {
    if (entryMenuCheckin) {
      setEditCheckinId(entryMenuCheckin.id);
      setEntryMenuTarget(null);
      return;
    }
    if (entryMenuActivity) {
      setEntryMenuTarget(null);
      openActivityComposer(entryMenuActivity);
    }
  }, [entryMenuActivity, entryMenuCheckin, openActivityComposer]);

  const handleConfirmDeleteEntry = useCallback(() => {
    if (entryMenuCheckin && deleteCheckin) {
      setConfirmIntent({
        kind: "delete-checkin",
        checkinId: entryMenuCheckin.id,
      });
      setEntryMenuTarget(null);
      return;
    }
    if (entryMenuActivity && deleteActivity) {
      setConfirmIntent({
        kind: "delete-activity",
        activityId: entryMenuActivity.id,
      });
      setEntryMenuTarget(null);
    }
  }, [deleteActivity, deleteCheckin, entryMenuActivity, entryMenuCheckin]);

  const hasDistancePosts = useMemo(
    () =>
      social.feedPosts.some(
        (post) =>
          (post.locationSource === "current" ||
            post.locationSource === "gym") &&
          typeof post.locationLatitude === "number" &&
          typeof post.locationLongitude === "number",
      ),
    [social.feedPosts],
  );

  const addViewerDistance = useCallback(
    (posts: EnrichedPost[]) => {
    const viewerCoordinates = viewerLocation.coordinates;
    if (!viewerCoordinates) return posts;

    return posts.map((post) => {
      if (
          (post.locationSource !== "current" &&
            post.locationSource !== "gym") ||
        typeof post.locationLatitude !== "number" ||
        typeof post.locationLongitude !== "number"
      ) {
        return { ...post, distanceKm: null, distanceLabel: null };
      }

      const postCoordinates: Coordinates = {
        latitude: post.locationLatitude,
        longitude: post.locationLongitude,
      };
        const distanceKm = calculateDistanceKm(
          viewerCoordinates,
          postCoordinates,
        );

      return {
        ...post,
        distanceKm,
        distanceLabel: `${formatDistanceKm(distanceKm)} de você`,
      };
    });
    },
    [viewerLocation.coordinates],
  );

  const feedPosts = useMemo<EnrichedPost[]>(
    () => addViewerDistance(social.feedPosts),
    [addViewerDistance, social.feedPosts],
  );
  const suggestedFeedPosts = useMemo<EnrichedPost[]>(
    () => addViewerDistance(social.suggestedFeedPosts ?? []),
    [addViewerDistance, social.suggestedFeedPosts],
  );

  const profilePosts = useMemo<EnrichedPost[]>(
    () => addViewerDistance(social.profilePosts ?? social.feedPosts),
    [addViewerDistance, social.feedPosts, social.profilePosts],
  );
  const postDetailTarget: EnrichedPost | null = useMemo(() => {
    if (!postDetailId) return null;
    return (
      feedPosts.find((post) => post.id === postDetailId) ??
      profilePosts.find((post) => post.id === postDetailId) ??
      null
    );
  }, [feedPosts, postDetailId, profilePosts]);
  // Sprint 5.11 — resolve o post pro PostDetailOverlay. Mesma estratégia
  // do postDetailTarget mas com state separado.
  const postDetailFullTarget: EnrichedPost | null = useMemo(() => {
    if (!postDetailFullId) return null;
    return (
      feedPosts.find((post) => post.id === postDetailFullId) ??
      profilePosts.find((post) => post.id === postDetailFullId) ??
      null
    );
  }, [feedPosts, postDetailFullId, profilePosts]);
  const likesTarget: EnrichedPost | null = useMemo(() => {
    if (!likesPostId) return null;
    return profilePosts.find((post) => post.id === likesPostId) ?? null;
  }, [likesPostId, profilePosts]);

  const sheetContextValue = useMemo(
    () => ({
      openSearch,
      openProfile,
      openEditProfile,
      openNotifications,
      unreadNotifications: social.unreadNotifications ?? 0,
    }),
    [
      openSearch,
      openProfile,
      openEditProfile,
      openNotifications,
      social.unreadNotifications,
    ],
  );

  const signOut = social.actions.signOut;
  const handleEditProfile = social.actions.updateProfile
    ? openEditProfile
    : undefined;
  const toggleFollowIgnoringResult = useCallback(
    async (userId: string) => {
      await social.actions.toggleFollow(userId);
    },
    [social.actions],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const cleanups: Array<() => void> = [];

    // Web detection: works in mobile browser/PWA where window.innerHeight stays
    // constant and visualViewport.height shrinks with the keyboard.
    if (window.visualViewport) {
      const viewport = window.visualViewport;
      const updateKeyboardState = () => {
        setKeyboardOpen(window.innerHeight - viewport.height > 120);
      };
      updateKeyboardState();
      viewport.addEventListener("resize", updateKeyboardState);
      viewport.addEventListener("scroll", updateKeyboardState);
      cleanups.push(() => {
        viewport.removeEventListener("resize", updateKeyboardState);
        viewport.removeEventListener("scroll", updateKeyboardState);
      });
    }

    // Native detection via Capacitor Keyboard plugin. In iOS Capacitor with
    // resize:"native" the WebView itself shrinks, so the visualViewport
    // heuristic above never triggers. attachCapacitorKeyboardListeners is
    // fully defensive — it tolerates addListener returning a handle either
    // synchronously or as a Promise, and never throws (see keyboardDetection
    // unit tests). A previous version assumed a Promise and crashed the app
    // on login inside the native iOS shell.
    const capKeyboard = (
      window as unknown as {
        Capacitor?: { Plugins?: { Keyboard?: KeyboardPluginLike } };
      }
    ).Capacitor?.Plugins?.Keyboard;

    if (capKeyboard) {
      cleanups.push(
        attachCapacitorKeyboardListeners(capKeyboard, setKeyboardOpen),
      );
    }

    // Sprint 3 — Fase 3.4: dismiss global do teclado em tap-fora-de-input.
    // Sintoma reportado: "entra o teclado e não conseguimos tirar da tela".
    // Causa: no iOS WebView, tap em <button>/<div>/<span> não tira foco do
    // input ativo automaticamente, então o teclado nativo fica preso.
    // Solução: ouvir `pointerdown` na raiz e blur o input ativo se o user
    // tocou em algo que não é editável. Não interfere em buttons (eles já
    // disparam suas ações antes do blur), nem em sheets (o backdrop fecha
    // sheet E teclado juntos, comportamento desejado).
    function handleGlobalPointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      // Se tap caiu em (ou dentro de) um editor, mantém o foco.
      if (target.closest('input, textarea, [contenteditable="true"]')) return;
      const active = document.activeElement as HTMLElement | null;
      if (!active) return;
      const isEditable =
        active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.getAttribute("contenteditable") === "true";
      if (isEditable && typeof active.blur === "function") {
        active.blur();
      }
    }
    document.addEventListener("pointerdown", handleGlobalPointerDown);
    cleanups.push(() =>
      document.removeEventListener("pointerdown", handleGlobalPointerDown),
    );

    return () => cleanups.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    if (
      social.currentUser.streakLitToday ||
      social.currentUser.currentStreak <= 0
    )
      return;

    const localHour = now.getHours();
    if (localHour < 18) return;

    const dayKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
    }).format(now);
    const storageKey = `gym-circle:streak-risk-notified:${social.currentUser.id}:${dayKey}`;
    try {
      if (window.localStorage.getItem(storageKey)) return;
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Sem localStorage, evita bloquear a UX; no máximo o aviso aparece de novo.
    }

    const title = "Seu círculo ainda está apagado";
    const body =
      "Poste uma foto ou story do treino para manter sua presença de hoje.";
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) =>
          registration.showNotification(title, {
            body,
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-192.png",
            tag: `streak-risk-${dayKey}`,
          }),
        )
        .catch(() => {
          new Notification(title, { body });
        });
      return;
    }
    new Notification(title, { body });
  }, [
    now,
    social.currentUser.currentStreak,
    social.currentUser.id,
    social.currentUser.streakLitToday,
  ]);

  const refresh = social.refresh;
  const triggerRefresh = useCallback(async () => {
    if (!refresh || refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh, refreshing]);

  const scrollFeedToTop = useCallback(() => {
    scrollRef.current?.scrollTo({ left: 0, top: 0, behavior: "smooth" });
    setScrollState("top");
  }, []);

  const handleAppScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      const nextTop = event.currentTarget.scrollTop;
      const previousTop = lastScrollTopRef.current;
      const delta = nextTop - previousTop;
      lastScrollTopRef.current = nextTop;

      if (activeScreen !== "feed") return;
      // Thresholds 6/-8 absorvem micro-jitter do inertial scroll do iOS.
      if (nextTop <= 12) {
        setScrollState("top");
        return;
      }
      if (delta > 6) {
        setScrollState("down");
        return;
      }
      if (delta < -8) setScrollState("up");
    },
    [activeScreen],
  );

  const handleBottomNavChange = useCallback(
    (screen: ScreenKey) => {
      if (screen === "feed" && activeScreen === "feed") {
        scrollFeedToTop();
        return;
      }
      if (screen === "feed") setScrollState("top");
      // Rastreio de treino (Fase 1): o "+" central abre o hub de criar em vez
      // de ir direto ao composer (iniciar treino / postar / check-in).
      if (screen === "post") {
        setWorkoutSessionActive(hasStoredWorkoutSession(social.currentUser.id));
        setCreateHubOpen(true);
        return;
      }
      if (screen === "checkin") setCheckinTargetGymId(null);
      if (screen === "profile") {
        // A aba Perfil representa sempre o perfil próprio. Garanta que uma
        // camada de perfil externo/My Circle deixada por uma navegação
        // anterior não permaneça acima da tela e da bottom navigation.
        setProfileOpenId(null);
        setMyCircleUserId(null);
      }
      setActiveScreen(screen);
    },
    [activeScreen, scrollFeedToTop, social.currentUser.id],
  );

  const openGymDetail = useCallback((gymId: string) => {
    setCheckinTargetGymId(gymId);
    setScrollState("top");
    setActiveScreen("checkin");
  }, []);

  const handleTouchStart = useCallback(
    (event: TouchEvent<HTMLDivElement>) => {
      const target = event.target;
      const ignoresAllGestures =
        target instanceof Element &&
        Boolean(target.closest(NO_SCREEN_SWIPE_SELECTOR));
      touchIgnoreScreenSwipeRef.current =
        ignoresAllGestures ||
        activeScreen === "profile" ||
        (target instanceof Element &&
          Boolean(target.closest(NO_TAB_SWIPE_SELECTOR)));
      // Troca horizontal de aba e pull-to-refresh têm zonas de exclusão
      // diferentes. Um botão/story bloqueia a troca de aba, mas no feed ainda
      // pode iniciar um arraste vertical. No Perfil mantemos botões excluídos
      // para não reintroduzir o cancelamento de taps corrigido anteriormente.
      touchIgnorePullRefreshRef.current =
        target instanceof Element &&
        Boolean(
          target.closest(
            activeScreen === "profile"
              ? NO_SCREEN_SWIPE_SELECTOR
              : NO_PULL_REFRESH_SELECTOR,
          ),
        );
      const touch = event.touches[0];
      touchStartXRef.current = touch?.clientX ?? null;
      touchLastXRef.current = touch?.clientX ?? null;
      touchLastYRef.current = touch?.clientY ?? null;
      touchStartScreenRef.current = activeScreen;
      touchStartYRef.current = touch?.clientY ?? null;
      touchPullingToRefreshRef.current = false;
      touchPullDistanceRef.current = 0;
    },
    [activeScreen],
  );

  const handleTouchMove = useCallback(
    (event: TouchEvent<HTMLDivElement>) => {
    if (touchIgnorePullRefreshRef.current || refreshing) return;
    const startY = touchStartYRef.current;
    const startX = touchStartXRef.current;
    const touch = event.touches[0];
    touchLastXRef.current = touch?.clientX ?? touchLastXRef.current;
    touchLastYRef.current = touch?.clientY ?? touchLastYRef.current;
    if (startY === null || (scrollRef.current?.scrollTop ?? 0) > 0) return;
    const currentY = touch?.clientY ?? startY;
    const currentX = touch?.clientX ?? startX ?? 0;
    const delta = currentY - startY;
    const deltaX = startX === null ? 0 : currentX - startX;
    if (delta <= 0) {
      touchPullDistanceRef.current = 0;
      setPullDistance(0);
      return;
    }
    if (delta < 10 || delta < Math.abs(deltaX) * 1.25) return;
    touchPullingToRefreshRef.current = true;
    event.preventDefault();
    touchPullDistanceRef.current = delta;
    setPullDistance(Math.min(94, delta * 0.48));
    },
    [refreshing],
  );

  const handleTouchEnd = useCallback(() => {
    const wasPullingToRefresh = touchPullingToRefreshRef.current;
    const ignorePullRefresh = touchIgnorePullRefreshRef.current;
    const shouldRefresh =
      !ignorePullRefresh &&
      wasPullingToRefresh &&
      touchPullDistanceRef.current >= PULL_REFRESH_THRESHOLD;
    const startX = touchStartXRef.current;
    const startY = touchStartYRef.current;
    const endX = touchLastXRef.current;
    const endY = touchLastYRef.current;
    const ignoreScreenSwipe = touchIgnoreScreenSwipeRef.current;
    touchStartYRef.current = null;
    touchStartXRef.current = null;
    touchLastXRef.current = null;
    touchLastYRef.current = null;
    touchIgnoreScreenSwipeRef.current = false;
    touchIgnorePullRefreshRef.current = false;
    touchPullingToRefreshRef.current = false;
    touchPullDistanceRef.current = 0;
    setPullDistance(0);
    if (shouldRefresh) void triggerRefresh();
    // Um alvo interativo bloqueia somente a navegação horizontal. O refresh
    // vertical já foi tratado acima e não pode ser descartado por essa regra.
    if (ignoreScreenSwipe) return;
    if (
      wasPullingToRefresh ||
      shouldRefresh ||
      startX === null ||
      startY === null ||
      endX === null ||
      endY === null
    ) {
      return;
    }
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    if (
      Math.abs(deltaX) < SCREEN_SWIPE_THRESHOLD ||
      Math.abs(deltaY) > SCREEN_SWIPE_MAX_VERTICAL ||
      Math.abs(deltaX) < Math.abs(deltaY) * SCREEN_SWIPE_DOMINANCE
    ) {
      return;
    }
    const currentIndex = screenOrder.indexOf(touchStartScreenRef.current);
    const nextIndex = deltaX < 0 ? currentIndex + 1 : currentIndex - 1;
    const next = screenOrder[nextIndex];
    if (next) {
      if (next === "feed") setScrollState("top");
      setActiveScreen(next);
    }
  }, [screenOrder, triggerRefresh]);

  // Sprint 3.5.3: derivados do MyCircleSheet (próprio user OU outro).
  const myCircleUser = useMemo<EnrichedUser | null>(() => {
    if (!myCircleUserId) return null;
    if (myCircleUserId === social.currentUser.id) return social.currentUser;
    return usersById[myCircleUserId] ?? null;
  }, [myCircleUserId, social.currentUser, usersById]);
  const myCircleUserPosts = useMemo<EnrichedPost[]>(() => {
    if (!myCircleUserId) return [];
    const relevant = profilePosts.filter(
      (p) =>
        p.userId === myCircleUserId ||
        p.acceptedParticipants?.some(
          (participant) => participant.id === myCircleUserId,
        ),
    );
    // Prioridade no calendário: post PRÓPRIO vence; o post em que o user foi
    // marcado só preenche o dia que NÃO tem post próprio. buildMonthWorkoutDays
    // pega o 1º post (com foto) por dia, então pomos os próprios na frente
    // (partição estável, preserva a ordem original dentro de cada grupo).
    const own = relevant.filter((p) => p.userId === myCircleUserId);
    const taggedOnly = relevant.filter((p) => p.userId !== myCircleUserId);
    return [...own, ...taggedOnly];
  }, [profilePosts, myCircleUserId]);

  const profileSheetUser = profileOpenId
    ? (usersById[profileOpenId] ?? null)
    : null;
  const profileSheetPosts = useMemo(() => {
    if (!profileOpenId) return [];
    return profilePosts.filter(
      (p) =>
        p.userId === profileOpenId ||
        p.acceptedParticipants?.some(
          (participant) => participant.id === profileOpenId,
        ),
    );
  }, [profilePosts, profileOpenId]);
  const currentUserPosts = useMemo(
    () =>
      profilePosts.filter(
        (p) =>
          p.userId === social.currentUser.id ||
          p.acceptedParticipants?.some(
            (participant) => participant.id === social.currentUser.id,
          ),
      ),
    [profilePosts, social.currentUser.id],
  );
  const currentUserAuthoredPosts = useMemo(
    () =>
      currentUserPosts.filter((post) => post.userId === social.currentUser.id),
    [currentUserPosts, social.currentUser.id],
  );

  const rewindUserId = social.currentUser.id;
  const rewindSeen = social.currentUser.contextualHintsSeen;
  const rewindReady = isDemo || (rewindSeen !== undefined && !social.homeLoading && social.currentUser.accountStatus === "active");
  const canOpenRewind = rewindReady && isRewindAvailable(now);
  const rewindOpen = canOpenRewind && openRewindFor === rewindUserId;
  const rewindAutoAllowed = canOpenRewind && isRewindPromptSeason(now) &&
    activeScreen === "feed" && !workoutSessionActive && !workoutOpen &&
    !social.selectedStory && !confirmIntent && !profileOpenId &&
    !postDetailFullId && !searchOpen && !notificationsOpen && !createHubOpen &&
    celebrationQueue.length === 0;
  const seenRewind = Boolean(rewindSeen?.[REWIND_ID]);
  const markRewindSeen = services.profiles.markContextualHintSeen;
  const demoRewindHistory = useMemo<RewindHistory | undefined>(() => isDemo ? ({
    dates: social.currentUser.workoutDays,
    workouts: currentUserAuthoredPosts.map((post) => ({
      date: post.workoutDate,
      types: post.workoutTypes?.length ? post.workoutTypes : [post.workoutType],
    })),
  }) : undefined, [currentUserAuthoredPosts, isDemo, social.currentUser.workoutDays]);

  useEffect(() => {
    if (!rewindAutoAllowed || rewindOpen || seenRewind || dismissedRewindFor === rewindUserId) return;
    const timer = window.setTimeout(() => {
      try {
        if (isAnnouncementDismissedLocally(window.localStorage, rewindUserId, REWIND_ID)) return;
      } catch {
        // Storage may be disabled in private sessions.
      }
      setOpenRewindFor(rewindUserId);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [dismissedRewindFor, rewindAutoAllowed, rewindOpen, rewindUserId, seenRewind]);

  const openRewind = useCallback(() => setOpenRewindFor(rewindUserId), [rewindUserId]);
  function closeRewind() {
    setOpenRewindFor(null);
    setDismissedRewindFor(rewindUserId);
    try {
      persistAnnouncementDismissal(window.localStorage, rewindUserId, REWIND_ID);
    } catch {
      // The in-memory dismissal still applies during this session.
    }
    if (!isDemo) void markRewindSeen(rewindUserId, REWIND_ID).catch(() => {});
  }

  // Assinatura por VALOR para o pipeline de achievements. O selector social
  // recria `currentUser` e pode recriar os arrays de posts/desafios mesmo sem
  // mudança de conteúdo; usar essas referências como deps fazia os effects de
  // backfill/celebração consultarem user_achievements a cada render.
  const achievementUserId = social.currentUser?.id ?? null;
  const achievementPostsSnapshot = currentUserAuthoredPosts.map((post) => ({
    createdAt: post.createdAt,
    gymId: post.gymId,
    workoutType: post.workoutType ?? null,
    workoutTypes: post.workoutTypes ?? null,
  }));
  const achievementSourceKey = JSON.stringify({
    challenges: monthlyChallenges
      .map((challenge) => ({
        completedAt: challenge.completedAt,
        description: challenge.description,
        goalTarget: challenge.goalTarget,
        id: challenge.id,
        isSecret: challenge.isSecret ?? false,
        periodKey: challenge.periodKey,
        progress: challenge.progress,
        rarity: challenge.rarity,
        title: challenge.title,
        trophyId: challenge.trophyId ?? null,
      }))
      .sort((a, b) =>
        `${a.periodKey}:${a.id}`.localeCompare(`${b.periodKey}:${b.id}`),
      ),
    posts: currentUserAuthoredPosts
      .map((post) => ({
        createdAt: post.createdAt,
        gymId: post.gymId,
        id: post.id,
        workoutType: post.workoutType ?? null,
        workoutTypes: post.workoutTypes ?? null,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    user: {
      activeDaysCount: social.currentUser.activeDaysCount,
      createdAt: social.currentUser.createdAt ?? null,
      followersCount: social.currentUser.followersCount,
      lastStreakRestoreUsedAt:
        social.currentUser.lastStreakRestoreUsedAt ?? null,
      longestStreak: social.currentUser.longestStreak,
      workoutsThisMonth: social.currentUser.workoutsThisMonth,
      workoutsThisWeek: social.currentUser.workoutsThisWeek,
    },
  });
  const achievementSourceRef = useRef({
    monthlyChallenges,
    posts: achievementPostsSnapshot,
    user: social.currentUser,
  });
  const achievementClientRef = useRef(services.client);
  const lastAchievementBackfillKeyRef = useRef<string | null>(null);
  const lastAchievementCelebrationCheckKeyRef = useRef<string | null>(null);

  // Atualizar refs não causa render nem request. Estes effects podem observar
  // referências instáveis; os effects de rede abaixo continuam chaveados só
  // pelas assinaturas primitivas e rodam depois destes na ordem do componente.
  useEffect(() => {
    achievementSourceRef.current = {
      monthlyChallenges,
      posts: achievementPostsSnapshot,
      user: social.currentUser,
    };
  }, [achievementPostsSnapshot, monthlyChallenges, social.currentUser]);
  useEffect(() => {
    achievementClientRef.current = services.client;
  }, [services.client]);

  // Performance Supabase — não hidratamos mais get_profile_posts no boot.
  // A RPC é cara; ela só roda quando a aba Perfil fica visível, ou quando o
  // usuário abre ProfileSheet/MyCircle. O cache/dedupe no hook compartilha
  // chamadas iguais entre essas superfícies.
  useEffect(() => {
    const currentUserId = social.currentUser?.id;
    if (!currentUserId || activeScreen !== "profile") return;
    // `social.actions` é um bundle recriado após merges do estado social.
    // Dependê-lo aqui fazia refresh -> merge -> nova actions -> refresh em
    // loop, congelando qualquer interação da aba Perfil. A action específica
    // preserva a reatividade sem transformar cada clique em novo refetch.
    void refreshProfilePostsForMyCircle?.(currentUserId);
  }, [activeScreen, refreshProfilePostsForMyCircle, social.currentUser?.id]);

  // Sprint 7.5.8 — Lazy backfill de user_achievements no boot. Compara
  // achievements derivados (getAllAchievements) com o que está no DB e
  // popula faltantes. Idempotente. Best-effort (errors logged, não
  // bloqueia UI). Sem isso, a RPC get_achievement_global_stats sempre
  // retornaria 0% — UI mostraria "Apenas 0% dos usuários" pra tudo.
  useEffect(() => {
    const currentUserId = achievementUserId;
    if (!currentUserId) return;
    const backfillKey = `${currentUserId}:${achievementSourceKey}`;
    if (lastAchievementBackfillKeyRef.current === backfillKey) return;
    // Marcamos antes da chamada. Como o service é best-effort e absorve o
    // erro, uma falha não pode virar retry infinito; novo conteúdo ou reload
    // gera uma nova tentativa segura.
    lastAchievementBackfillKeyRef.current = backfillKey;
    const source = achievementSourceRef.current;
    const allAchievements = getAllAchievements({
      user: source.user,
      postsCount: source.posts.length,
      hasUsedStreakRestore: Boolean(source.user.lastStreakRestoreUsedAt),
      posts: source.posts,
      monthlyChallenges: source.monthlyChallenges,
    });
    void backfillUserAchievements(
      achievementClientRef.current,
      currentUserId,
      allAchievements,
    );
  }, [achievementSourceKey, achievementUserId]);

  // Sprint 7.5.11 — Carrega queue de achievements uncelebrated.
  // Roda AFTER backfill effect (mesmas deps) pra capturar os recém
  // inseridos. Cross-ref composite IDs com allAchievements pra resolver
  // shape completo (label/description/iconKey/rarity). Best-effort.
  useEffect(() => {
    const currentUserId = achievementUserId;
    if (!currentUserId) return;
    const celebrationCheckKey = `${currentUserId}:${achievementSourceKey}`;
    if (lastAchievementCelebrationCheckKeyRef.current === celebrationCheckKey) {
      return;
    }
    let cancelled = false;
    // Delay levemente pra dar tempo do backfill rodar primeiro
    const timer = setTimeout(async () => {
      // O ref só é marcado quando o timer realmente começa. Assim o ciclo
      // setup/cleanup extra do React Strict Mode não cancela a única checagem.
      if (
        lastAchievementCelebrationCheckKeyRef.current === celebrationCheckKey
      ) {
        return;
      }
      lastAchievementCelebrationCheckKeyRef.current = celebrationCheckKey;
      try {
        const compositeIds = await loadUncelebratedAchievementIds(
          achievementClientRef.current,
          currentUserId,
        );
        if (cancelled || compositeIds.length === 0) return;
        const source = achievementSourceRef.current;
        const allAchievements = getAllAchievements({
          user: source.user,
          postsCount: source.posts.length,
          hasUsedStreakRestore: Boolean(source.user.lastStreakRestoreUsedAt),
          posts: source.posts,
          monthlyChallenges: source.monthlyChallenges,
        });
        const resolved = resolveAchievementsByCompositeIds(
          compositeIds,
          allAchievements,
        );
        if (!cancelled && resolved.length > 0) {
          setCelebrationQueue(resolved);
          setCelebrationIndex(0);
        }
      } catch (err) {
        console.warn("[celebrations] load failed:", err);
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [achievementSourceKey, achievementUserId]);

  // Sprint 9.5.4 — listeners pro inverse bridge. SwiftUI OtherProfileView
  // posta eventos quando user toca em ações que precisam roteamento web
  // (chat, report, block, openPost). Web app responde abrindo a surface
  // correspondente. Cleanup automático via remove().
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE !== "true") return;
    let cleanups: Array<() => Promise<void>> = [];
    let cancelled = false;
    void (async () => {
      try {
        const { GymCircleNativeBridge } =
          await import("./native/GymCircleNativeBridge");
        if (!(await GymCircleNativeBridge.isAvailable())) return;

        const openChatHandle = await GymCircleNativeBridge.addListener<{
          userId: string;
        }>("openChat", ({ userId }) => {
          openChatWithUser(userId);
        });
        const openPostHandle = await GymCircleNativeBridge.addListener<{
          postId: string;
        }>("openPost", ({ postId }) => {
          setPostDetailFullId(postId);
        });
        const reportHandle = await GymCircleNativeBridge.addListener<{
          userId: string;
        }>("reportUser", ({ userId }) => {
          // Sprint 10.5 — wire pro report real (reason fixa "other" por
          // agora; modal de motivo customizado fica pra sprint dedicada).
          // social.actions.reportUser persiste em reports + dispara
          // moderation pipeline server-side.
          void social.actions.reportUser?.(userId, "other");
        });
        const blockHandle = await GymCircleNativeBridge.addListener<{
          userId: string;
        }>("blockUser", ({ userId }) => {
          void social.actions.blockUser?.(userId);
        });

        if (cancelled) {
          await Promise.all([
            openChatHandle.remove(),
            openPostHandle.remove(),
            reportHandle.remove(),
            blockHandle.remove(),
          ]);
        } else {
          cleanups = [
            () => openChatHandle.remove(),
            () => openPostHandle.remove(),
            () => reportHandle.remove(),
            () => blockHandle.remove(),
          ];
        }
      } catch (err) {
        console.warn("[Native bridge] listener wire failed:", err);
      }
    })();
    return () => {
      cancelled = true;
      void Promise.all(cleanups.map((fn) => fn()));
    };
  }, [social.actions, openChatWithUser]);

  // Sprint 8.13.3 — bridge híbrido pra celebration queue.
  // Quando flag NEXT_PUBLIC_USE_NATIVE_MYCIRCLE=true E plugin disponível,
  // despacha cada achievement da queue como presentCelebration nativo
  // sequencialmente. NativeCelebrationHost cuida do markCelebrated DB call
  // internamente. Após despacho, zera state local pra não renderizar
  // overlay web duplicado. Em falha (plugin não disponível), state local
  // permanece e overlay web roda normalmente.
  useEffect(() => {
    if (celebrationQueue.length === 0) return;
    if (process.env.NEXT_PUBLIC_USE_NATIVE_MYCIRCLE !== "true") return;
    const currentUserId = social.currentUser?.id;
    if (!currentUserId) return;

    let cancelled = false;
    void (async () => {
      try {
        const { GymCircleNativeBridge } =
          await import("./native/GymCircleNativeBridge");
        if (!(await GymCircleNativeBridge.isAvailable())) return;
        for (const achievement of celebrationQueue) {
          if (cancelled) break;
          try {
            await GymCircleNativeBridge.presentCelebration({
              userId: currentUserId,
              compositeId: getAchievementCompositeId(achievement),
            });
          } catch (err) {
            console.warn("[Celebration] native present failed:", err);
          }
        }
        if (!cancelled) {
          setCelebrationQueue([]);
          setCelebrationIndex(0);
        }
      } catch (err) {
        console.warn("[Celebration] native bridge unavailable:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [celebrationQueue, social.currentUser?.id]);

  // Assinaturas estáveis (string) do que o effect de desafios abaixo
  // realmente consome. Depender das REFERÊNCIAS de `social.currentUser`,
  // `workoutDays` e `currentUserPosts` fazia o effect re-disparar a cada
  // render (o selector recria `currentUser` a cada render); como o effect
  // chama setMonthlyChallenges (novo array), isso virava um loop infinito
  // de fetch (monthly_challenges + user_achievements) que travava o app —
  // no boot ele disparava centenas de requisições. Chavear por VALOR mata o
  // loop sem perder reatividade às mudanças reais de dados.
  const monthlyChallengeUserId = social.currentUser?.id ?? null;
  const monthlyChallengeWorkoutDaysKey = (
    social.currentUser?.workoutDays ?? []
  ).join(",");
  const monthlyChallengePostsKey = currentUserPosts
    .map(
      (post) =>
        `${post.workoutDate ?? ""}|${post.workoutType ?? ""}|${(post.workoutTypes ?? []).join("/")}|${post.acceptedParticipants?.length ?? 0}|${post.media?.length ?? 1}`,
    )
    .join(";");

  // Sprint 7.5.6 + 7.5.10 + 17 — carrega desafios mensais + recomputa
  // progress baseado em workoutDays + posts atuais. Suporta os 6
  // goal_kinds: workouts_in_month, workout_type_specific, group_workouts,
  // distinct_types, streak_in_month, perfect_month. Re-roda quando
  // currentUserPosts muda (ex.: publish → refresh), então o desafio
  // reage NA HORA do post. Best-effort.
  useEffect(() => {
    const currentUserId = social.currentUser?.id;
    if (!currentUserId) return;
    let cancelled = false;
    (async () => {
      try {
        const challenges = await loadMonthlyChallenges(
          services.client,
          currentUserId,
          { locale: i18n.language },
        );
        if (cancelled) return;
        const workoutDays = social.currentUser.workoutDays ?? [];
        const challengePosts = currentUserPosts.map((post) => ({
          workoutDate: post.workoutDate,
          workoutType: post.workoutType ?? null,
          // Fix pós-Sprint 13: tags adicionais também contam pros goal
          // kinds de tipo (distinct_types / workout_type_specific).
          workoutTypes: post.workoutTypes ?? null,
          // Treino em grupo = 2+ pessoas no total: autor implícito + 1
          // participante accepted já conta (antes exigia 2+ accepted =
          // 3 pessoas, e dupla nunca progredia o desafio).
          hasAcceptedGroup: (post.acceptedParticipants?.length ?? 0) >= 1,
          // Desafio Popstar — nº de mídias do carrossel (single = 1).
          mediaCount: post.media?.length ?? 1,
        }));
        const updatedChallenges: MonthlyChallengeData[] = [];
        for (const challenge of challenges) {
          const result = recomputeChallengeProgress(challenge, {
            workoutDays,
            posts: challengePosts,
          });
          // Sprint 17 (guard B5) — só sobe: recompute com dados parciais
          // não rebaixa a barra na UI nem persiste valor menor (o sync
          // tem o mesmo guard).
          if (result.progress > challenge.progress || result.justCompleted) {
            void syncChallengeProgress(
              services.client,
              currentUserId,
              challenge,
              result,
            ).catch((err) => {
              console.warn("[challenges] sync failed:", err);
            });
            updatedChallenges.push({
              ...challenge,
              progress: result.progress,
              completedAt: result.justCompleted
                ? new Date().toISOString()
                : challenge.completedAt,
            });
          } else {
            updatedChallenges.push(challenge);
          }
        }
        setMonthlyChallenges(updatedChallenges);
      } catch (err) {
        console.warn("[challenges] load failed:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Chaveado pelas assinaturas de VALOR acima (workoutDays/posts) em vez das
    // referências, que mudavam a cada render e causavam loop de fetch.
    // currentUser e currentUserPosts são lidos por conteúdo dentro do effect,
    // refletido nessas keys — por isso não entram como deps de referência.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    services.client,
    monthlyChallengeUserId,
    monthlyChallengeWorkoutDaysKey,
    monthlyChallengePostsKey,
    i18n.language,
  ]);

  const viewedMonthlyChallengeUserId =
    myCircleUserId && myCircleUserId !== social.currentUser.id
      ? myCircleUserId
      : null;

  useEffect(() => {
    if (!viewedMonthlyChallengeUserId) return;
    if (monthlyChallengesByUser[viewedMonthlyChallengeUserId]) return;

    let cancelled = false;
    void loadMonthlyChallenges(services.client, viewedMonthlyChallengeUserId, {
      locale: i18n.language,
    })
      .then((challenges) => {
        if (cancelled) return;
        setMonthlyChallengesByUser((current) => ({
          ...current,
          [viewedMonthlyChallengeUserId]: challenges,
        }));
      })
      .catch((err) => {
        console.warn("[challenges] viewer load failed:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    i18n.language,
    monthlyChallengesByUser,
    services.client,
    viewedMonthlyChallengeUserId,
  ]);

  const monthlyRecap = useMemo(
    () =>
      buildMonthlyRecap({
        now,
        posts: currentUserPosts,
        user: social.currentUser,
        // Sprint 5.10 — undefined preserva default (mês corrente). Quando
        // user escolhe via picker, period vem populado.
        period: recapPeriod ?? undefined,
      }),
    [currentUserPosts, now, recapPeriod, social.currentUser],
  );
  const recentPostLocations = useMemo(
    () =>
      getRecentPostLocations(
        social.currentUser.id,
        currentUserPosts,
        social.gyms ?? [],
      ),
    [currentUserPosts, social.currentUser.id, social.gyms],
  );
  const restoreCountdown = useMemo(
    () =>
      formatRestoreCountdown(social.currentUser.streakRestoreDeadlineAt, now),
    [now, social.currentUser.streakRestoreDeadlineAt],
  );
  const canUseStreakRestore = Boolean(
    social.actions.useStreakRestore &&
      social.currentUser.streakRestoreStatus === "available" &&
      social.currentUser.streakRestoresAvailable > 0 &&
      restoreCountdown,
  );
  const restorePromptKey = canUseStreakRestore
    ? `${social.currentUser.streakRestoreMissedDate ?? "missed"}:${social.currentUser.streakRestoreDeadlineAt}`
    : null;
  const restorePromptOpen = Boolean(
    canUseStreakRestore &&
      restorePromptKey &&
      restorePromptDismissedKey !== restorePromptKey &&
      !confirmIntent,
  );
  const activeConfirmKind = restorePromptOpen
    ? "restore-streak"
    : (confirmIntent?.kind ?? null);
  const storyGroups = useMemo(
    () => social.storyGroups ?? [],
    [social.storyGroups],
  );
  const selectedStoryId = social.selectedStory?.id ?? null;
  const selectedStorySequence = useMemo(
    () => social.selectedStoryGroup?.stories ?? [],
    [social.selectedStoryGroup?.stories],
  );
  const nextStoryId = useMemo(
    () => getAdjacentStoryId(selectedStorySequence, selectedStoryId, 1),
    [selectedStoryId, selectedStorySequence],
  );
  const previousStoryId = useMemo(
    () => getAdjacentStoryId(selectedStorySequence, selectedStoryId, -1),
    [selectedStoryId, selectedStorySequence],
  );
  const nextUnseenStoryId = useMemo(
    () => getNewestUnseenStoryId(storyGroups, selectedStoryId),
    [selectedStoryId, storyGroups],
  );

  useAndroidBackButton(() => {
    if (restorePromptOpen && restorePromptKey) {
      setRestorePromptDismissedKey(restorePromptKey);
      return true;
    }
    if (confirmIntent) {
      setConfirmIntent(null);
      return true;
    }
    if (integrateHealthOpen) {
      setIntegrateHealthOpen(false);
      return true;
    }
    if (integratePostId) {
      setIntegratePostId(null);
      setIntegrateWorkoutDate(null);
      setIntegratedActivities([]);
      setIntegrateError(null);
      return true;
    }
    if (editPostId || editCheckinId) {
      setEditPostId(null);
      setEditCheckinId(null);
      return true;
    }
    if (detailWorkout) {
      setDetailWorkout(null);
      return true;
    }
    if (entryMenuTarget) {
      setEntryMenuTarget(null);
      return true;
    }
    if (postMenuId) {
      setPostMenuId(null);
      return true;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return true;
    }
    if (adminOpen) {
      setAdminOpen(false);
      return true;
    }
    if (notificationsOpen) {
      setNotificationsOpen(false);
      return true;
    }
    if (trainerWorkspaceOpen) {
      setTrainerWorkspaceOpen(false);
      return true;
    }
    if (trainerProfileOpen) {
      setTrainerProfileOpen(false);
      return true;
    }
    if (editOpen) {
      setEditOpen(false);
      return true;
    }
    if (recapPeriodPickerOpen) {
      setRecapPeriodPickerOpen(false);
      return true;
    }
    if (recapCoverPickerOpen) {
      setRecapCoverPickerOpen(false);
      return true;
    }
    if (monthlyRecapOpen) {
      setMonthlyRecapOpen(false);
      return true;
    }
    if (followListOverlay) {
      setFollowListOverlay(null);
      return true;
    }
    if (likesPostId) {
      setLikesPostId(null);
      return true;
    }
    if (postDetailId) {
      setPostDetailId(null);
      return true;
    }
    if (achievementDetail) {
      setAchievementDetail(null);
      return true;
    }
    if (celebrationQueue.length > 0) {
      setCelebrationQueue([]);
      setCelebrationIndex(0);
      return true;
    }
    if (postDetailFullId) {
      setPostDetailFullId(null);
      return true;
    }
    if (badgesSheetOpen) {
      setBadgesSheetOpen(false);
      return true;
    }
    if (myCircleUserId) {
      setMyCircleUserId(null);
      return true;
    }
    if (profileOpenId) {
      setProfileOpenId(null);
      return true;
    }
    if (searchOpen) {
      setSearchOpen(false);
      return true;
    }
    if (social.selectedStory) {
      setStoryPlaybackMode(null);
      social.actions.closeStory();
      return true;
    }
    if (workoutOpen) {
      setWorkoutOpen(false);
      return true;
    }
    if (createHubOpen) {
      setCreateHubOpen(false);
      return true;
    }
    if (chatThreadOpen) {
      setChatTargetUserId(null);
      setChatThreadOpen(false);
      return true;
    }
    if (activeScreen === "post") {
      setComposerActivity(null);
      setComposerWorkoutDate(null);
      setActiveScreen("feed");
      return true;
    }
    if (activeScreen !== "feed") {
      setActiveScreen("feed");
      return true;
    }
    return false;
  });

  // Sprint 1 v1.1.1 B1 (re-fix): índice do autor atual + flags cross-author
  // pra navegação contínua estilo Instagram. O commit 09ef246 referenciou
  // estas vars no JSX (`hasNext={hasNextStoryOrAuthor}`) mas o Edit das
  // definições falhou silenciosamente — TS quebrou no build. Adicionando
  // aqui agora.
  const currentGroupIndex = useMemo(() => {
    const groupId = social.selectedStoryGroup?.id ?? null;
    if (!groupId) return -1;
    return storyGroups.findIndex((group) => group.id === groupId);
  }, [social.selectedStoryGroup?.id, storyGroups]);
  const hasNextStoryOrAuthor = useMemo(() => {
    if (storyPlaybackMode === "unseen") return Boolean(nextUnseenStoryId);
    return (
      Boolean(nextStoryId) ||
      (currentGroupIndex >= 0 && currentGroupIndex < storyGroups.length - 1)
    );
  }, [
    currentGroupIndex,
    nextStoryId,
    nextUnseenStoryId,
    storyGroups.length,
    storyPlaybackMode,
  ]);
  const hasPrevStoryOrAuthor = useMemo(
    () => Boolean(previousStoryId) || currentGroupIndex > 0,
    [currentGroupIndex, previousStoryId],
  );

  // Sprint 2.3: pré-carrega + pré-decodifica a mídia da PRÓXIMA story
  // assim que o user abre uma. Quando avançar (swipe/tap), a próxima já
  // está pronta — troca instantânea sem flash preto.
  // Pula vídeos (file inteiro é grande demais; <video preload="metadata"
  // nativo já cuida do necessário).
  useEffect(() => {
    if (!nextStoryId) return;
    const nextStory = selectedStorySequence.find((s) => s.id === nextStoryId);
    if (!nextStory) return;
    if (nextStory.mediaType === "video") return;
    const src = nextStory.imageUrl;
    if (!src) return;
    void preloadImage(src);
  }, [nextStoryId, selectedStorySequence]);

  const currentUserStoryGroup = useMemo(
    () =>
      storyGroups.find((group) => group.id === social.currentUser.id) ?? null,
    [social.currentUser.id, storyGroups],
  );
  const profileSheetStoryGroup = useMemo(
    () =>
      profileOpenId
        ? (storyGroups.find((group) => group.id === profileOpenId) ?? null)
        : null,
    [profileOpenId, storyGroups],
  );
  const openStoryById = useCallback(
    (storyId: string | null) => {
      if (!storyId) {
        social.actions.closeStory();
        return;
      }
      social.actions.openStory(storyId);
    },
    [social.actions],
  );
  const startStoryPlayback = useCallback(
    (storyId: string) => {
      const mode = getStoryPlaybackMode(storyGroups, storyId);
      if (!mode) return;
      setStoryPlaybackMode(mode);
      social.actions.openStory(storyId);
    },
    [social.actions, storyGroups],
  );
  const closeStoryPlayback = useCallback(() => {
    setStoryPlaybackMode(null);
    social.actions.closeStory();
  }, [social.actions]);
  // Sprint 1 v1.1.1 B1: navegação cross-author Instagram-like.
  // openNextStory: próximo no autor atual → senão primeiro do próximo
  // autor → senão closeStory() (fim absoluto da fila).
  // openPreviousStory: anterior no autor atual → senão último do autor
  // anterior. Sem hook novo — usa social.actions.openStory(id) que já
  // auto-resolve o grupo a partir do storyId.
  const openNextStory = useCallback(() => {
    if (storyPlaybackMode === "unseen") {
      if (nextUnseenStoryId) {
        openStoryById(nextUnseenStoryId);
      } else {
        closeStoryPlayback();
      }
      return;
    }
    if (nextStoryId) {
      openStoryById(nextStoryId);
      return;
    }
    const nextGroup =
      currentGroupIndex >= 0 ? storyGroups[currentGroupIndex + 1] : undefined;
    const firstOfNext = nextGroup?.stories[0];
    if (firstOfNext) {
      social.actions.openStory(firstOfNext.id);
      return;
    }
    closeStoryPlayback();
  }, [
    closeStoryPlayback,
    currentGroupIndex,
    nextStoryId,
    nextUnseenStoryId,
    openStoryById,
    social.actions,
    storyGroups,
    storyPlaybackMode,
  ]);
  const openPreviousStory = useCallback(() => {
    if (previousStoryId) {
      openStoryById(previousStoryId);
      return;
    }
    const prevGroup =
      currentGroupIndex > 0 ? storyGroups[currentGroupIndex - 1] : undefined;
    const lastOfPrev = prevGroup?.stories[prevGroup.stories.length - 1];
    if (lastOfPrev) {
      social.actions.openStory(lastOfPrev.id);
    }
  }, [
    currentGroupIndex,
    openStoryById,
    previousStoryId,
    social.actions,
    storyGroups,
  ]);

  useEffect(() => {
    const urls = [
      ...social.feedPosts
        .filter((post) => post.mediaType !== "video")
        .slice(0, 3)
        .map((post) => post.thumbnailUrl ?? post.imageUrl),
      ...social.storyBubbles
        .filter((story) => story.mediaType !== "video")
        .slice(0, 2)
        .map((story) => story.thumbnailUrl ?? story.imageUrl),
      ...storyGroups
        .flatMap((group) => group.stories)
        .filter((story) => story.mediaType !== "video")
        .slice(0, 2)
        .map((story) => story.thumbnailUrl ?? story.imageUrl),
      ...allUsers
        .map((user) => user.avatarUrl)
        .filter((url): url is string => Boolean(url))
        .slice(0, 8),
    ];

    for (const url of Array.from(new Set(urls))) {
      const image = new window.Image();
      image.decoding = "async";
      image.src = url;
    }
  }, [allUsers, social.feedPosts, social.storyBubbles, storyGroups]);

  const screen = useMemo(() => {
    switch (activeScreen) {
      case "profile":
        return (
          <ProfileScreen
            currentUser={social.currentUser}
            monthDays={social.socialStats.monthDays}
            nearbyUsers={social.nearbyUsers}
            onEditProfile={handleEditProfile}
            onEditTrainerProfile={
              TRAINER_PROFILES_ENABLED
                ? () => setTrainerProfileOpen(true)
                : undefined
            }
            trainerProfileRefreshKey={trainerProfileRefreshKey}
            onOpenTrainerWorkspace={
              TRAINER_PROFILES_ENABLED
                ? () => setTrainerWorkspaceOpen(true)
                : undefined
            }
            trainerWorkspaceRefreshKey={trainerWorkspaceRefreshKey}
            onOpenAdmin={
              social.currentUser.username.toLowerCase() === "dudy"
                ? openAdmin
                : undefined
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenFollowers={() => void openFollowListOverlay("followers")}
            onOpenFollowing={() => void openFollowListOverlay("following")}
            onSelectUser={openProfile}
            onToggleFollow={toggleFollowIgnoringResult}
            posts={currentUserPosts}
            // Sprint 5.11 — tap em foto do grid abre PostDetailOverlay
            // (página completa estilo Instagram). Antes abria
            // CommentsBottomSheet (overlay só de comentários) — bug
            // reportado pelo user no smoke iPhone.
            onOpenPost={openPostDetailFull}
            onOpenMyCircle={() => openMyCircle(social.currentUser.id)}
            onOpenRewind={canOpenRewind ? openRewind : undefined}
            onUseStreakRestore={social.actions.useStreakRestore}
            onDismissProfileCompletionNotice={
              social.actions.dismissProfileCompletionNotice
            }
            // Sprint 7C.2 — chips inline usam o sistema ContextualHint pra
            // persistir dismiss individual cross-device. Mesma action que
            // outras surfaces vão consumir nas Sprints 7C.3/7C.4.
            onMarkContextualHintSeen={social.actions.markContextualHintSeen}
            // Sprint 7.5.5 — Featured Achievements row tap abre overlay.
            onOpenAchievementDetail={openAchievementDetailHybrid}
            // Sprint 15.5 — botão no header da row abre o Hall da Fama.
            onOpenAchievements={openBadges}
            onLoadMorePosts={() =>
              social.actions.loadMoreProfilePosts?.(social.currentUser.id)
            }
            postsHasMore={
              social.profilePostsPageInfo?.[social.currentUser.id]?.hasMore ??
              false
            }
            postsLoadingMore={
              social.profilePostsPageInfo?.[social.currentUser.id]?.loading ??
              false
            }
            hasStory={Boolean(currentUserStoryGroup)}
            storyViewed={currentUserStoryGroup?.viewed ?? false}
            onOpenStory={
              currentUserStoryGroup
                ? () => startStoryPlayback(currentUserStoryGroup.id)
                : undefined
            }
          />
        );
      case "chat":
        return (
          <ChatScreen
            conversations={social.chatConversations ?? []}
            loading={social.chatLoading && !social.chatHydrated}
            messages={social.chatMessages ?? []}
            currentUser={social.currentUser}
            knownUsers={allUsers}
            onConversationOpen={social.actions.markChatConversationRead}
            onCreateGroupConversation={social.actions.createGroupConversation}
            onDeleteConversation={social.actions.deleteChatConversation}
            onDeleteConversationById={social.actions.deleteChatConversationById}
            onSearchUsers={social.actions.searchProfiles}
            onSendMessage={social.actions.sendChatMessage}
            onSelectUser={openProfile}
            onSelectedUserIdChange={setChatTargetUserId}
            onThreadOpen={social.actions.markChatThreadRead}
            onThreadViewChange={setChatThreadOpen}
            onUploadImage={onUploadChatImage}
            selectedUserId={chatTargetUserId}
            selectedUser={
              chatTargetUserId ? (usersById[chatTargetUserId] ?? null) : null
            }
            suggestedUsers={social.suggestedUsers}
          />
        );
      case "post":
        return (
          <PostScreen
            activityContext={composerActivity}
            currentUser={social.currentUser}
            gyms={social.gyms ?? []}
            onCatalogPlace={social.actions.catalogPlace}
            onCancel={() => {
              setComposerActivity(null);
              setComposerWorkoutDate(null);
              setScrollState("top");
              setActiveScreen("feed");
            }}
            onCreateCheckin={async (gymId, workoutDate) => {
              await social.actions.createCheckin?.(gymId, workoutDate);
              setComposerWorkoutDate(null);
              setScrollState("top");
              setActiveScreen("feed");
            }}
            onPublish={async (input) => {
              await social.actions.publishWorkout({
                ...input,
                // Post nascido do treino encerrado fica linkado à atividade
                // (id demo- é do modo mock e não existe no banco).
                sourceActivityId:
                  composerActivity && !composerActivity.id.startsWith("demo-")
                    ? composerActivity.id
                    : input.sourceActivityId,
              });
              setComposerActivity(null);
              setComposerWorkoutDate(null);
              setScrollState("top");
              // Registrar treino volta pro MyCircle (calendário) em vez do feed,
              // já que o post não sobe no feed; post normal vai pro feed.
              if (input.workoutDate) {
                setMyCircleUserId(social.currentUser.id);
                setActiveScreen("feed");
              } else {
                setActiveScreen("feed");
              }
            }}
            onUploadImage={onUploadImage}
            recentLocations={recentPostLocations}
            taggableUsers={allUsers.filter(
              (user) => user.id !== social.currentUser.id,
            )}
            workoutDate={composerWorkoutDate ?? undefined}
          />
        );
      case "checkin":
        return (
          <CheckInScreen
            currentUser={social.currentUser}
            gyms={social.gyms ?? []}
            initialGymId={checkinTargetGymId}
            onCatalogPlace={social.actions.catalogPlace}
            onCheckIn={async (gymId) => {
              if (social.actions.createCheckin) {
                await social.actions.createCheckin(gymId);
                return;
              }
              const gym = social.gyms?.find((item) => item.id === gymId);
              if (gym) await social.actions.checkIn(gym.name);
            }}
            onSelectUser={openProfile}
            posts={social.feedPosts}
            users={social.users ?? {}}
          />
        );
      case "feed":
      default:
        return (
          <FeedScreen
            currentUser={social.currentUser}
            feedActivities={social.feedActivities ?? []}
            feedCheckins={social.feedCheckins}
            feedPosts={feedPosts}
            suggestedFeedPosts={suggestedFeedPosts}
            formatTime={social.formatPostClock}
            onAddActivityPhoto={openActivityComposer}
            onOpenActivityDetails={(activity) =>
              setDetailWorkout({ ...activity, activityId: activity.id })
            }
            onOpenPostWorkoutDetail={setDetailWorkout}
            hasDistancePosts={hasDistancePosts}
            headerHidden={scrollState === "down"}
            feedHasMore={social.feedHasMore}
            feedLoadingMore={social.feedLoadingMore}
            onCreatePost={() => {
              setComposerWorkoutDate(null);
              setActiveScreen("post");
            }}
            onLikePost={social.actions.likePost}
            onLoadMoreFeed={social.actions.loadMoreFeed}
            onOpenLikes={openLikes}
            // Sprint 3.6.6 bug fix: este wire estava errado —
            // `social.actions.refreshPostDetails` é só uma DATA action
            // (refetch likes/comments do post), não abre o sheet. O
            // handler local `openPostDetail` faz `setPostDetailId(postId)`
            // E chama o refresh em paralelo (linhas 299-305). Sem isso,
            // clicar em "comentar" no feed só refazia o fetch sem abrir
            // o `CommentsBottomSheet` — o user reportou "não consegue
            // comentar em posts de outras pessoas".
            // Pattern correto: as linhas 883/1128 já usam `openPostDetail`
            // pro mesmo callback (`onOpenPost`) nos profile sheets.
            onOpenPostDetails={openPostDetail}
            onEditPost={openEditPost}
            onOpenPostMenu={openPostMenu}
            onOpenActivityMenu={openActivityMenu}
            onOpenCheckinMenu={openCheckinMenu}
            onSelectGym={openGymDetail}
            onEditCheckin={promoteCheckin ? openEditCheckin : undefined}
            onOpenStory={startStoryPlayback}
            onSharePostToChat={social.actions.sharePostToChat}
            onDismissViewerLocationPrompt={viewerLocation.dismiss}
            onRequestViewerLocation={viewerLocation.request}
            onSelectUser={openProfile}
            onToggleFollow={toggleFollowIgnoringResult}
            resolveUser={resolveUser}
            stories={storyGroups}
            postShareTargets={followedUsers}
            suggestedUsers={social.suggestedUsers}
            viewerLocationError={viewerLocation.error}
            viewerLocationStatus={viewerLocation.status}
            loading={Boolean(
              social.homeLoading ||
                (social.currentUser.followingCount === 0 &&
                  social.secondaryLoading),
            )}
          />
        );
    }
  }, [
    activeScreen,
    canOpenRewind,
    openRewind,
    checkinTargetGymId,
    composerActivity,
    composerWorkoutDate,
    chatTargetUserId,
    allUsers,
    followedUsers,
    openAchievementDetailHybrid,
    openBadges,
    openGymDetail,
    openMyCircle,
    feedPosts,
    suggestedFeedPosts,
    scrollState,
    hasDistancePosts,
    social,
    onUploadImage,
    onUploadChatImage,
    handleEditProfile,
    trainerProfileRefreshKey,
    trainerWorkspaceRefreshKey,
    toggleFollowIgnoringResult,
    openAdmin,
    openProfile,
    openFollowListOverlay,
    openPostDetail,
    openPostDetailFull,
    openLikes,
    openEditPost,
    usersById,
    resolveUser,
    openPostMenu,
    openActivityMenu,
    openCheckinMenu,
    openActivityComposer,
    openEditCheckin,
    promoteCheckin,
    currentUserPosts,
    recentPostLocations,
    currentUserStoryGroup,
    storyGroups,
    startStoryPlayback,
    viewerLocation.dismiss,
    viewerLocation.error,
    viewerLocation.request,
    viewerLocation.status,
  ]);

  return (
    <SearchSheetProvider value={sheetContextValue}>
      <main className="min-h-[100dvh] bg-black text-white">
        <div className="relative mx-auto h-[100dvh] min-h-[100dvh] w-full max-w-none overflow-hidden bg-black shadow-none sm:max-w-[480px] lg:border-x lg:border-white/[0.06] lg:shadow-[0_0_90px_rgba(0,0,0,0.92)]">
          <div className="gc-phone-shell relative h-full">
            <div
              className="pointer-events-none absolute left-1/2 top-[calc(var(--gc-safe-top)+10px)] z-40 grid size-10 -translate-x-1/2 place-items-center rounded-full border border-white/[0.08] bg-black/72 text-[var(--gc-brand)] opacity-0 shadow-[0_0_28px_rgba(48,213,255,0.18)] backdrop-blur-2xl transition-opacity duration-200"
              style={{ opacity: pullDistance > 8 || refreshing ? 1 : 0 }}
            >
              <RefreshCw
                className={refreshing ? "animate-spin" : undefined}
                size={18}
                style={{
                  transform: refreshing
                    ? undefined
                    : `rotate(${pullDistance * 2.2}deg)`,
                }}
              />
            </div>
            {/* Scroll area ocupa a tela inteira; BottomNav abaixo é posicionado
                absolute pra eliminar a faixa preta que ficava atrás dele no
                layout flex-col anterior. O feed sangra até o fundo, e o pill
                do tab bar com backdrop-blur sobrepõe o conteúdo (iOS-style). */}
            <div
              className="gc-scrollbar h-full overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+96px)]"
              onTouchEnd={handleTouchEnd}
              onTouchMove={handleTouchMove}
              onTouchStart={handleTouchStart}
              onScroll={handleAppScroll}
              ref={scrollRef}
            >
              <div
                className="min-h-full"
                style={{
                  transform: pullDistance
                    ? `translateY(${pullDistance}px)`
                    : undefined,
                  transition: pullDistance
                    ? undefined
                    : "transform 260ms var(--gc-ease-ios)",
                }}
              >
                {screen}
              </div>
            </div>
            {activeScreen !== "post" &&
            !keyboardOpen &&
            !(activeScreen === "chat" && chatThreadOpen) ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30">
                <div className="pointer-events-auto">
                  <BottomNav
                    active={activeScreen}
                    hidden={activeScreen === "feed" && scrollState === "up"}
                    onChange={handleBottomNavChange}
                    unreadMessages={social.unreadMessages ?? 0}
                  />
                </div>
              </div>
            ) : null}
          </div>
          {/* Rastreio de treino (Fase 1): hub do "+" + treino cronometrado web. */}
          <CreateHubSheet
            hasActiveWorkout={workoutSessionActive}
            onCheckIn={() => {
              setCreateHubOpen(false);
              setCheckinTargetGymId(null);
              setScrollState("top");
              setActiveScreen("checkin");
            }}
            onClose={() => setCreateHubOpen(false)}
            onPostWorkout={() => {
              setCreateHubOpen(false);
              setComposerWorkoutDate(null);
              setComposerActivity(null);
              setScrollState("top");
              setActiveScreen("post");
            }}
            onStartWorkout={() => {
              setCreateHubOpen(false);
              setWorkoutOpen(true);
            }}
            open={createHubOpen}
          />
          <WebWorkoutScreen
            userId={social.currentUser.id}
            onCompose={(activity) => {
              setWorkoutOpen(false);
              setComposerActivity(activity);
              setComposerWorkoutDate(null);
              setScrollState("top");
              setActiveScreen("post");
            }}
            onClose={() => setWorkoutOpen(false)}
            onFinish={
              social.actions.finishWebActivity ??
              (async (input) => ({
                // Fallback do modo demo (mock não tem Supabase).
                id: `demo-${Date.now()}`,
                workoutDate: input.endedAt.slice(0, 10),
                elapsedS: input.elapsedS,
              }))
            }
            onUpdateWorkoutNotes={social.actions.updateWorkoutNotes}
            onSessionChange={setWorkoutSessionActive}
            open={workoutOpen}
          />
          <StoryViewer
            currentUserId={social.currentUser.id}
            hasNext={hasNextStoryOrAuthor}
            hasPrevious={hasPrevStoryOrAuthor}
            onClose={closeStoryPlayback}
            onDeleteStory={social.actions.deleteStory}
            onLikeStory={social.actions.likeStory}
            onNext={openNextStory}
            onPrevious={openPreviousStory}
            onMuteStoryAuthor={social.actions.muteStoryAuthor}
            onReportStory={social.actions.reportStory}
            onReplyStory={social.actions.replyToStory}
            onSelectUser={(userId) => {
              closeStoryPlayback();
              openProfile(userId);
            }}
            onShareStoryToChat={social.actions.shareStoryToChat}
            onUnfollowUser={toggleFollowIgnoringResult}
            shareTargets={social.suggestedUsers.filter(
              (user) => user.id !== social.currentUser.id,
            )}
            story={social.selectedStory}
          />
          <UserSearchSheet
            currentUserId={social.currentUser.id}
            onClose={closeSearch}
            onSelectUser={(userId) => {
              closeSearch();
              openProfile(userId);
            }}
            onToggleFollow={(userId) => {
              void social.actions.toggleFollow(userId);
            }}
            onSearchUsers={social.actions.searchProfiles}
            open={searchOpen}
            users={allUsers}
          />
          <ProfileSheet
            currentUserId={social.currentUser.id}
            onBlockUser={social.actions.blockUser}
            onClose={closeProfile}
            onMessageUser={openChatWithUser}
            onReportUser={social.actions.reportUser}
            hasStory={Boolean(profileSheetStoryGroup)}
            storyViewed={profileSheetStoryGroup?.viewed ?? false}
            onOpenStory={
              profileSheetStoryGroup
                  ? () => {
                    closeProfile();
                    startStoryPlayback(profileSheetStoryGroup.id);
                  }
                : undefined
            }
            onToggleFollow={toggleFollowIgnoringResult}
            open={profileOpenId !== null}
            onOpenMyCircle={() =>
              profileSheetUser && openMyCircle(profileSheetUser.id)
            }
            // Sprint 5.11 — ver coment em currentUser ProfileScreen acima.
            onOpenPost={openPostDetailFull}
            posts={profileSheetPosts}
            onLoadMorePosts={
              profileSheetUser
                ? () =>
                    social.actions.loadMoreProfilePosts?.(profileSheetUser.id)
                : undefined
            }
            postsHasMore={
              profileSheetUser
                ? (social.profilePostsPageInfo?.[profileSheetUser.id]
                    ?.hasMore ?? false)
                : false
            }
            postsLoadingMore={
              profileSheetUser
                ? (social.profilePostsPageInfo?.[profileSheetUser.id]
                    ?.loading ?? false)
                : false
            }
            user={profileSheetUser}
          />
          <MyCircleSheet
            isOwn={myCircleUser?.id === social.currentUser.id}
            monthlyRecap={
              myCircleUser?.id === social.currentUser.id ? monthlyRecap : null
            }
            ranking={social.ranking}
            onLoadRanking={social.loadRanking}
            currentUserId={social.currentUser.id}
            onClose={closeMyCircle}
            onOpenBadges={openBadges}
            // Sprint 15.5 — tap em artefato das Conquistas em destaque abre
            // o detail (mesmo handler do perfil/hall).
            onOpenAchievementDetail={openAchievementDetailHybrid}
            onOpenMonthlyRecap={
              myCircleUser?.id === social.currentUser.id
                ? () => {
                    void openMonthlyRecapHybrid();
                  }
                : undefined
            }
            // Sprint 5.8 — calendar mini-foto tappable abre PostDetail.
            // Sprint 5.11 — usa overlay full-screen (estilo Instagram) em
            // vez do CommentsBottomSheet, igual aos profile grids.
            onOpenPost={openPostDetailFull}
            // "Registrar treino" — só no calendário do próprio user: tap num
            // dia treinado sem post abre o composer travado naquela data.
            onRegisterWorkout={
              myCircleUser?.id === social.currentUser.id
                ? registerWorkoutForDay
                : undefined
            }
            // Sprint 5.10 — CTA secundário "Outro período" abre o picker
            // de período pro user escolher mês passado OU ano inteiro.
            // Mesma checagem isOwn do recap principal — recap é asset do
            // próprio user.
            onOpenRecapPeriodPicker={
              myCircleUser?.id === social.currentUser.id
                ? () => setRecapPeriodPickerOpen(true)
                : undefined
            }
            onVisibleMonthChange={handleMyCircleVisibleMonthChange}
            // Sprint 7C.3 — banner "primeira visita" do hub usa o sistema
            // ContextualHint (Sprint 7C.1) pra persistir dismiss cross-device.
            onMarkContextualHintSeen={social.actions.markContextualHintSeen}
            // Sprint 7.5.6 — desafios mensais carregados no boot para o
            // próprio user e sob demanda para perfis visualizados.
            monthlyChallenges={
              myCircleUser?.id === social.currentUser.id
                ? monthlyChallenges
                : myCircleUser
                  ? monthlyChallengesByUser[myCircleUser.id]
                  : undefined
            }
            open={myCircleUserId !== null}
            posts={myCircleUserPosts}
            user={myCircleUser}
          />
          {/* Sprint 7.5.4 — AchievementsSheet (Hall da Fama) substitui o
              BadgesSheet legacy. Trabalha com Achievement nativo direto —
              sem adapter Badge → Achievement. 6 tabs (Tudo + 5 categorias)
              + 3 sub-seções por estado. Tap em qualquer card abre o
              AchievementDetailOverlay (Sprint 7.5.2). */}
          <AchievementsSheet
            // Sprint 20.3 — desafios do mês entram no Hall também quando
            // estamos vendo outra pessoa; o Hall é social, não privado.
            // Sprint 15.5 — o hall também abre direto do PERFIL (botão nas
            // Conquistas em destaque), onde myCircleUser ainda é null →
            // fallback pro próprio user (a tab Perfil é sempre o current user).
            monthlyChallenges={
              (myCircleUser ?? social.currentUser).id === social.currentUser.id
                ? monthlyChallenges
                : monthlyChallengesByUser[
                    (myCircleUser ?? social.currentUser).id
                  ]
            }
            onClose={closeBadges}
            onOpenAchievementDetail={openAchievementDetailHybrid}
            open={badgesSheetOpen}
            posts={myCircleUser ? myCircleUserPosts : currentUserPosts}
            user={myCircleUser ?? social.currentUser}
          />
          {/* Sprint 5.11 — overlay full-screen do post (estilo Instagram).
              Aberto via tap em foto do grid (Profile, ProfileSheet, calendar
              do MyCircle). Dentro do overlay, "Comentários" abre o
              CommentsBottomSheet por cima (compartilha openPostDetail). */}
          <PostDetailOverlay
            currentUser={social.currentUser}
            formatTime={social.formatPostClock}
            onClose={closePostDetailFull}
            onLikePost={social.actions.likePost}
            onOpenComments={openPostDetail}
            onOpenLikes={openLikes}
            onOpenPostMenu={openPostMenu}
            onEditPost={openEditPost}
            onOpenWorkoutDetail={setDetailWorkout}
            onSelectUser={(userId) => {
              closePostDetailFull();
              openProfile(userId);
            }}
            onSharePostToChat={social.actions.sharePostToChat}
            onToggleFollow={toggleFollowIgnoringResult}
            open={postDetailFullId !== null}
            post={postDetailFullTarget}
            resolveUser={resolveUser}
            shareTargets={followedUsers}
          />
          {/* Sprint 7.5.2 — overlay Apple Fitness style pra qualquer
              achievement. Stats (earnedAt/count/rarity %) ainda null —
              sub-fase futura wires user_achievements queries. */}
          <AchievementDetailOverlay
            achievement={achievementDetail}
            onClose={() => setAchievementDetail(null)}
            open={achievementDetail !== null}
            showUnlockHint={
              achievementDetail !== null && !achievementDetail.earned
            }
          />
          {/* Sprint 7.5.11 — Celebration full-screen com confetti escala-
              do por raridade. Render quando há queue + boot terminou. */}
          {celebrationQueue.length > 0 &&
          celebrationIndex < celebrationQueue.length ? (
            <AchievementCelebrationOverlay
              achievement={celebrationQueue[celebrationIndex] ?? null}
              onDismiss={() => {
                const currentUserId = social.currentUser?.id;
                const current = celebrationQueue[celebrationIndex];
                if (currentUserId && current) {
                  void markAchievementCelebrated(
                    services.client,
                    currentUserId,
                    getAchievementCompositeId(current),
                  );
                }
                // Avança próximo OU fecha queue
                if (celebrationIndex + 1 >= celebrationQueue.length) {
                  setCelebrationQueue([]);
                  setCelebrationIndex(0);
                } else {
                  setCelebrationIndex((i) => i + 1);
                }
              }}
              onSkipAll={() => {
                const currentUserId = social.currentUser?.id;
                if (currentUserId) {
                  void markAllAchievementsCelebrated(
                    services.client,
                    currentUserId,
                  );
                }
                setCelebrationQueue([]);
                setCelebrationIndex(0);
              }}
              open={celebrationQueue.length > 0}
              queueIndex={celebrationIndex + 1}
              queueTotal={celebrationQueue.length}
            />
          ) : null}
          <CommentsBottomSheet
            currentUser={social.currentUser}
            currentUserId={social.currentUser.id}
            mentionUsers={followedUsers}
            onClose={closePostDetail}
            onCommentPost={social.actions.commentPost}
            onDeleteComment={social.actions.deleteComment}
            onLikeComment={social.actions.likeComment}
            onSelectUser={(userId) => {
              closePostDetail();
              openProfile(userId);
            }}
            open={postDetailId !== null}
            post={postDetailTarget}
            resolveUser={resolveUser}
            loading={commentsStatus === "loading"}
            loadError={commentsStatus === "error"}
            onRetry={() => {
              if (postDetailId) openPostDetail(postDetailId);
            }}
          />
          <LikesOverlay
            currentUserId={social.currentUser.id}
            onClose={closeLikes}
            onSelectUser={(userId) => {
              closeLikes();
              openProfile(userId);
            }}
            onToggleFollow={toggleFollowIgnoringResult}
            open={likesPostId !== null}
            users={
              likesTarget
                ? getLikesOverlayUsers({
                    currentUserId: social.currentUser.id,
                    likedByPreview: likesTarget.likedByPreview,
                    likedByUsers: likesTarget.likedByUsers,
                    postOwnerId: likesTarget.userId,
                  })
                : []
            }
          />
          <FollowListOverlay
            currentUserId={social.currentUser.id}
            kind={followListOverlay?.kind ?? "followers"}
            loading={followListOverlay?.loading ?? false}
            onClose={closeFollowListOverlay}
            onSelectUser={(userId) => {
              closeFollowListOverlay();
              openProfile(userId);
            }}
            onToggleFollow={toggleFollowFromFollowList}
            open={followListOverlay !== null}
            users={followListOverlay?.users ?? []}
          />
          <MonthlyRecapSheet
            onClose={() => setMonthlyRecapOpen(false)}
            onOpenCoverPicker={openRecapCoverPicker}
            open={monthlyRecapOpen}
            recap={monthlyRecap}
            user={social.currentUser}
          />
          <RecapCoverPickerSheet
            monthLabel={monthlyRecap.monthLabel}
            // Sprint 5.10 — startsWith funciona tanto pra mês ("2026-05" matches
            // "2026-05-XX") quanto pra ano ("2026" matches "2026-XX-XX").
            monthPosts={currentUserPosts.filter((post) =>
              post.workoutDate.startsWith(monthlyRecap.monthKey),
            )}
            onClose={closeRecapCoverPicker}
            onSelect={async (postId) => {
              await social.actions.setMonthlyRecapCover?.(
                monthlyRecap.monthKey,
                postId,
              );
            }}
            open={recapCoverPickerOpen}
            selectedPostId={
              social.currentUser.monthlyRecapCovers?.[monthlyRecap.monthKey] ??
              null
            }
          />
          {/* Sprint 5.10 — Picker de período (mês ou ano). Aberto via botão
              "Outro período" no MyCircle. Após escolha, atualizamos recapPeriod
              state e abrimos o MonthlyRecapSheet com os dados do período novo. */}
          <RecapPeriodPickerSheet
            currentPeriod={
              recapPeriod ?? {
                kind: "month",
                year: new Date().getFullYear(),
                month: new Date().getMonth() + 1,
              }
            }
            now={now}
            onClose={() => setRecapPeriodPickerOpen(false)}
            onSelect={(period) => {
              setRecapPeriod(period);
              void openMonthlyRecapHybrid(getRecapPeriodKey(period));
            }}
            open={recapPeriodPickerOpen}
          />
          {social.actions.updateProfile ? (
            <EditProfileSheet
              currentUser={social.currentUser}
              onClose={closeEditProfile}
              gyms={social.gyms ?? []}
              onCatalogPlace={social.actions.catalogPlace}
              onSave={social.actions.updateProfile}
              onUploadAvatar={onUploadAvatar}
              open={editOpen}
            />
          ) : null}
          {TRAINER_PROFILES_ENABLED ? (
            <>
              <TrainerProfileForm
                fallbackName={social.currentUser.name}
                onClose={() => setTrainerProfileOpen(false)}
                onSaved={() => {
                  setTrainerProfileRefreshKey((current) => current + 1);
                }}
                open={trainerProfileOpen}
                userId={social.currentUser.id}
              />
              <TrainerWorkspaceSheet
                fallbackName={social.currentUser.name}
                onChanged={() => {
                  setTrainerWorkspaceRefreshKey((current) => current + 1);
                }}
                onClose={() => setTrainerWorkspaceOpen(false)}
                open={trainerWorkspaceOpen}
                userId={social.currentUser.id}
              />
            </>
          ) : null}
          <NotificationsSheet
            currentUserId={social.currentUser.id}
            onAcceptFollowRequest={social.actions.acceptFollowRequest}
            onAcceptPostTag={social.actions.acceptPostTag}
            onAcceptStoryTag={social.actions.acceptStoryTag}
            onClose={closeNotifications}
            onFollowBack={social.actions.toggleFollow}
            onRejectFollowRequest={social.actions.rejectFollowRequest}
            onRejectPostTag={social.actions.rejectPostTag}
            onRejectStoryTag={social.actions.rejectStoryTag}
            onMarkAllRead={social.actions.markNotificationsRead}
            onSelectUser={(userId) => {
              setNotificationsOpen(false);
              openProfile(userId);
            }}
            onOpenPost={(postId) => {
              // Sprint 11.4 — notificação like/comment abre a publicação.
              setNotificationsOpen(false);
              openPostDetailFull(postId);
            }}
            open={notificationsOpen}
            users={usersById}
          />
          <AdminPanelSheet onClose={closeAdmin} open={adminOpen} />
          <AccountSettingsSheet
            isPrivate={social.currentUser.isPrivate}
            onClose={() => setSettingsOpen(false)}
            onOpenTrainerProfile={
              TRAINER_PROFILES_ENABLED
                ? () => {
                    setSettingsOpen(false);
                    setTrainerProfileOpen(true);
                  }
                : undefined
            }
            onDeleteAccount={
              social.actions.requestAccountDeletion
                ? () => {
                    setSettingsOpen(false);
                    setConfirmIntent({ kind: "delete-account" });
                  }
                : undefined
            }
            onSignOut={
              signOut
                ? () => {
                    setSettingsOpen(false);
                    setConfirmIntent({ kind: "sign-out" });
                  }
                : undefined
            }
            onSuspendAccount={
              social.actions.suspendAccount
                ? () => {
                    setSettingsOpen(false);
                    setConfirmIntent({ kind: "suspend-account" });
                  }
                : undefined
            }
            onTogglePrivate={(() => {
              // Sprint 4.5: TS narrowing perde dentro da async callback,
              // então capturamos a ref local após o check. updateProfile
              // ficar undefined depois é impossível no runtime (binding é
              // estável durante a vida do componente), mas TS é conservador.
              const updateProfile = social.actions.updateProfile;
              if (!updateProfile) return undefined;
              return async (next: boolean) => {
                // Sprint 4.5: wire direto pra updateProfile com patch
                // parcial { isPrivate }. RLS já respeita o flag.
                await updateProfile({ isPrivate: next });
              };
            })()}
            onTogglePush={
              platformCapabilities.nativePush
                ? async (next) => {
              // Sprint 4.5: toggle de push notifications. Persiste em
              // localStorage + chama service nativo:
              //   ON  → requestPushPermission (prompt iOS + register token)
              //   OFF → unregisterPushToken (revoga no backend)
              // Se permission for negada pelo user, retornamos o estado
              // anterior pra UI refletir a realidade.
                    const { PushNotificationsService } =
                      await import("./native/PushNotificationsService");
              if (next) {
                try {
                  const result =
                    await PushNotificationsService.requestPushPermission(
                      social.currentUser.id,
                      services.push,
                    );
                  if (result.status === "registered") {
                    setPushEnabled(true);
                    try {
                            window.localStorage.setItem(
                              "gc-push-enabled",
                              "true",
                            );
                    } catch {
                      /* localStorage indisponível — silencioso */
                    }
                    return { status: "registered" as const };
                  } else {
                    setPushEnabled(false);
                    if (result.status === "failed") {
                      return {
                        status: "failed" as const,
                        errorDetail:
                          result.error instanceof Error
                            ? result.error.message
                            : typeof result.error === "string"
                              ? result.error
                              : "unknown_error",
                      };
                    }
                    return { status: result.status };
                  }
                } catch (error) {
                  setPushEnabled(false);
                  return {
                    status: "failed" as const,
                    errorDetail:
                            error instanceof Error
                              ? error.message
                              : "unknown_error",
                  };
                }
              } else {
                await PushNotificationsService.unregisterDeviceToken(
                  social.currentUser.id,
                  services.push,
                );
                setPushEnabled(false);
                try {
                  window.localStorage.setItem("gc-push-enabled", "false");
                } catch {
                  /* idem */
                }
                return { status: "disabled" as const };
              }
                  }
                : undefined
            }
            open={settingsOpen}
            pushEnabled={pushEnabled}
          />
          <PostMenuSheet
            isOwner={Boolean(
              canManageOwnPost &&
              postMenuTarget?.userId === social.currentUser.id,
            )}
            onBlock={() => {
              const userId = postMenuTarget?.userId;
              setPostMenuId(null);
              if (userId) void social.actions.blockUser?.(userId);
            }}
            onClose={closePostMenu}
            onDelete={handleConfirmDeletePost}
            onEdit={handleStartEditPost}
            onMute={() => {
              const userId = postMenuTarget?.userId;
              setPostMenuId(null);
              if (userId) void social.actions.mutePostAuthor?.(userId);
            }}
            onReport={() => {
              const target = postMenuTarget;
              setPostMenuId(null);
              if (target)
                void social.actions.reportPost?.(target.id, target.userId);
            }}
            onIntegrateWorkout={
              canManageOwnPost &&
              postMenuTarget?.userId === social.currentUser.id &&
              social.actions.integrateWorkoutIntoPost
                ? openIntegrateWorkout
                : undefined
            }
            open={postMenuId !== null}
          />
          <PostMenuSheet
            deleteLabel={
              entryMenuTarget?.kind === "checkin"
                ? t("postMenu.deleteCheckin")
                : t("postMenu.deleteActivity")
            }
            editLabel={
              entryMenuTarget?.kind === "checkin"
                ? t("postMenu.editCheckin")
                : t("postMenu.editActivity")
            }
            isOwner
            onClose={closeEntryMenu}
            onDelete={handleConfirmDeleteEntry}
            onEdit={handleStartEditEntry}
            open={entryMenuTarget !== null}
          />
          {detailWorkout ? (
            <WorkoutDetailOverlay
              key={
                detailWorkout.activityId ??
                detailWorkout.postId ??
                `${detailWorkout.activityType}:${detailWorkout.startedAt ?? "unknown"}`
              }
              loadWorkoutDetail={social.actions.fetchWorkoutDetail}
              loadPostWorkoutDetails={social.actions.fetchPostWorkoutDetails}
              workout={detailWorkout}
              onClose={() => setDetailWorkout(null)}
            />
          ) : null}
          <IntegrateWorkoutSheet
            activities={mergeableActivities}
            error={integrateError}
            integratedActivities={integratedActivities}
            integratingId={integratingId}
            loading={mergeableLoading}
            onClose={() => {
              setIntegratePostId(null);
              setIntegrateWorkoutDate(null);
              setIntegratedActivities([]);
              setIntegrateError(null);
            }}
            onImportFromAppleHealth={
              platformCapabilities.appleHealthImport
                ? () => setIntegrateHealthOpen(true)
                : undefined
            }
            onSelect={handleIntegrateSelect}
            open={integratePostId !== null && !integrateHealthOpen}
          />
          {platformCapabilities.appleHealthImport ? (
          <HealthKitImportSheet
            completionMode="integrate"
            onClose={() => setIntegrateHealthOpen(false)}
            onImport={importHealthWorkout}
            onImported={handleImportedHealthWorkout}
            open={integrateHealthOpen}
            requestPermissionOnOpen
          />
          ) : null}
          {editPost ? (
            <EditPostSheet
              checkin={editCheckinTarget}
              gyms={social.gyms ?? []}
              onCatalogPlace={social.actions.catalogPlace}
              onClose={closeEditPost}
              onConvertPostToCheckin={social.actions.convertPostToCheckin}
              onPromoteCheckin={promoteCheckin}
              onSave={editPost}
              onUpdateCheckin={social.actions.updateCheckin}
              onUploadImage={onUploadImage}
              open={editPostId !== null || editCheckinId !== null}
              post={editPostTarget}
              recentLocations={recentPostLocations}
              taggableUsers={allUsers.filter(
                (user) => user.id !== social.currentUser.id,
              )}
            />
          ) : null}
          <ConfirmSheet
            cancelLabel={t("common.cancel")}
            confirmLabel={
              activeConfirmKind === "delete-account"
                ? "Excluir minha conta"
                : activeConfirmKind === "suspend-account"
                  ? "Suspender conta"
                  : activeConfirmKind === "sign-out"
                    ? "Sair"
                    : activeConfirmKind === "restore-streak"
                      ? "Restaurar"
                      : activeConfirmKind === "delete-checkin"
                        ? t("postMenu.deleteCheckin")
                        : activeConfirmKind === "delete-activity"
                          ? t("postMenu.deleteActivity")
                          : t("postMenu.deletePost")
            }
            description={
              activeConfirmKind === "delete-account"
                ? "Seu perfil será desativado e o pedido fica pendente pra processamento interno. Você pode pedir restauração contatando suporte antes do prazo final."
                : activeConfirmKind === "suspend-account"
                  ? "Sua conta ficará oculta do feed, busca, stories e sugestões. Você será desconectado e receberá um link por email para reativar."
                  : activeConfirmKind === "sign-out"
                    ? "Você volta para a tela inicial. Sua conta continua ativa e seus dados permanecem salvos."
                    : activeConfirmKind === "restore-streak"
                      ? `Use 1 restaurador para proteger o dia que passou. ${restoreCountdown ?? "A janela está quase acabando."}`
                      : activeConfirmKind === "delete-checkin"
                        ? t("postMenu.deleteCheckinDescription")
                        : activeConfirmKind === "delete-activity"
                          ? t("postMenu.deleteActivityDescription")
                          : "Não dá pra desfazer. O post some do feed e do seu perfil."
            }
            onClose={() => {
              if (restorePromptOpen && restorePromptKey) {
                setRestorePromptDismissedKey(restorePromptKey);
                return;
              }
              setConfirmIntent(null);
            }}
            onConfirm={async () => {
              if (restorePromptOpen) {
                if (restorePromptKey)
                  setRestorePromptDismissedKey(restorePromptKey);
                await social.actions.useStreakRestore?.();
                return;
              }
              const intent = confirmIntent;
              if (!intent) return;
              setConfirmIntent(null);
              if (intent.kind === "delete-post" && deletePost) {
                if (postDetailId === intent.postId) closePostDetail();
                // Sprint 5.11 — também fecha o overlay full-screen quando
                // user deleta o post que está sendo exibido lá.
                if (postDetailFullId === intent.postId) closePostDetailFull();
                await deletePost(intent.postId);
                return;
              }
              if (intent.kind === "delete-checkin" && deleteCheckin) {
                await deleteCheckin(intent.checkinId);
                return;
              }
              if (intent.kind === "delete-activity" && deleteActivity) {
                await deleteActivity(intent.activityId);
                return;
              }
              if (intent.kind === "delete-account") {
                await social.actions.requestAccountDeletion?.(
                  "Solicitado pelo usuário no app",
                );
                return;
              }
              if (intent.kind === "suspend-account") {
                await social.actions.suspendAccount?.();
                return;
              }
              if (intent.kind === "sign-out") {
                await social.actions.signOut?.();
                return;
              }
              if (intent.kind === "restore-streak") {
                await social.actions.useStreakRestore?.();
              }
            }}
            open={Boolean(activeConfirmKind)}
            title={
              activeConfirmKind === "delete-account"
                ? "Excluir sua conta?"
                : activeConfirmKind === "suspend-account"
                  ? "Suspender sua conta?"
                  : activeConfirmKind === "sign-out"
                    ? "Sair da conta?"
                    : activeConfirmKind === "restore-streak"
                      ? "Restaurar streak?"
                      : activeConfirmKind === "delete-checkin"
                        ? t("postMenu.deleteCheckinTitle")
                        : activeConfirmKind === "delete-activity"
                          ? t("postMenu.deleteActivityTitle")
                          : "Apagar esse post?"
            }
            tone={
              activeConfirmKind === "restore-streak" ||
              activeConfirmKind === "sign-out"
                ? "default"
                : "destructive"
            }
          />
          <ToastFeedback feedback={social.feedback} />
          {!rewindOpen && <AnnouncementOverlay
            currentUserId={social.currentUser?.id}
            seen={social.currentUser?.contextualHintsSeen}
          />}
          {rewindOpen && (
            <YearRewind
              demoHistory={demoRewindHistory}
              key={`${rewindUserId}:${rewindThroughDate(now)}`}
              onClose={closeRewind}
              through={rewindThroughDate(now)}
              user={social.currentUser}
            />
          )}
        </div>
      </main>
    </SearchSheetProvider>
  );
}

function formatRestoreCountdown(
  deadlineAt: string | null | undefined,
  now: Date,
) {
  if (!deadlineAt) return null;
  const diff = new Date(deadlineAt).getTime() - now.getTime();
  if (diff <= 0) return null;
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.max(1, Math.ceil((diff % 3600000) / 60000));
  if (hours <= 0) return `Restam ${minutes}min`;
  return `Restam ${hours}h`;
}
