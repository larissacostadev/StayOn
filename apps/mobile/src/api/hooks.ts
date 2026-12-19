import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { addFile, api, saveTokens } from './client';
import { setSession, useSession as useAuthSession } from './session';
import type {
  Achievements, Activity, AiMessage, Challenge, Comment, Conversation, Exercise, LastSets, Me, Measurement, NutritionDay, Plan, PlanWeek, Post, Profile, Progress,
  CoachKind, DietTargets, Food, MealFood, ProClient, ProClientDetail, MealOptions, ProDashboard, ProProfile, PublicProfile, Recipe, RecipeSuggestion, ExerciseStats, SetLog, Thread, TodayOn, UserSummary, Workout,
  ClientAiMessage, ClientFile, ClientFileKind, ClientRoutine, ConsultMode, Consultation,
  ClientOverview, DietTemplate, DietTemplateBody, WorkoutTemplate, Fast, Fasting, ReminderSettings, SetPlan, ShopKind, ShoppingList, StrengthRow,
} from './types';

// ------------------------------------------------------------------ keys
export const qk = {
  me: ['me'] as const, feed: (f: string) => ['feed', f] as const, post: (id: number) => ['post', id] as const, comments: (id: number) => ['comments', id] as const,
  todayOn: ['todayOn'] as const, user: (id: number) => ['user', id] as const, userPosts: (id: number) => ['userPosts', id] as const, userMedia: (id: number) => ['userMedia', id] as const,
  userSummary: (id: number) => ['userSummary', id] as const, plan: ['plan'] as const, week: (s?: string) => ['week', s ?? 'now'] as const, workout: (id: number) => ['workout', id] as const,
  session: (id: number) => ['session', id] as const, last: (exId: number) => ['last', exId] as const, exercises: (q: string, g?: string) => ['exercises', q, g ?? ''] as const,
  exercise: (id: number) => ['exercise', id] as const, activities: (t?: string) => ['activities', t ?? 'all'] as const, activity: (id: number) => ['activity', id] as const,
  nutrition: ['nutrition'] as const, progress: (p: string) => ['progress', p] as const, measurements: ['measurements'] as const, achievements: ['achievements'] as const,
  challenges: ['challenges'] as const, conversations: ['conversations'] as const, unread: ['unread'] as const, thread: (id: number) => ['thread', id] as const, ai: ['ai'] as const,
};

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: QueryKey[]) => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k })));
}

// ------------------------------------------------------------------ me / account
export const useMe = () => {
  const { session } = useAuthSession();
  const q = useQuery({ queryKey: qk.me, queryFn: () => api<Me>('/me'), enabled: !!session });
  // Signed out, the query waits: screens keep showing "loading" while the app goes back to the start.
  return session ? q : { ...q, isLoading: true };
};

// ------------------------------------------------------------------ sign in / sign up / sessions
type AuthAnswer = { accessToken: string; refreshToken: string; user: { id: number; role: 'user' | 'pro' } };
export type DeviceSession = { id: string; device: string; createdAt: string; lastUsedAt: string; current: boolean };

/** Sign in or sign up: saves the session and starts with an empty cache (no data from another account). */
function useAuthMutation<B>(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: B) => api<AuthAnswer>(path, { method: 'POST', json: b, auth: false }),
    onSuccess: async (r) => { qc.clear(); await saveTokens(r); },
  });
}
export const useLogin = () => useAuthMutation<{ email: string; password: string }>('/auth/login');
export const useRegister = () => useAuthMutation<{ email: string; password: string; displayName: string; acceptTerms: true; acceptHealth: true }>('/auth/register');
export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }).catch(() => undefined), // signing out always works on the phone
    onSettled: async () => { await setSession(null); qc.clear(); },
  });
}
export const useForgotPassword = () => useMutation({ mutationFn: (b: { email: string }) => api<{ ok: true; message: string }>('/auth/password/forgot', { method: 'POST', json: b, auth: false }) });
export const useResetPassword = () => useMutation({ mutationFn: (b: { email: string; code: string; password: string }) => api<{ ok: true; message: string }>('/auth/password/reset', { method: 'POST', json: b, auth: false }) });
// ------------------------------------------------------------------ health hubs (Apple Saúde / Health Connect)
export type HealthDevice = { id: number; source: 'apple_health' | 'health_connect'; name: string; scopes: string[]; connectedAt: string; lastSyncAt: string | null; samples: number };
export type HealthDay = { date: string; steps: number | null; activeKcal: number | null; sleepMin: number | null; restingHr: number | null; distanceKm: number | null };
export const useHealthDevices = () => useQuery({ queryKey: ['healthDevices'], queryFn: () => api<HealthDevice[]>('/health/devices') });
export const useHealthSummary = (days = 7) => useQuery({ queryKey: ['healthSummary', days], queryFn: () => api<{ days: HealthDay[] }>('/health/summary', { query: { days } }) });
export function useDisconnectDevice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { id: number; erase: boolean }) => api<void>(`/health/devices/${b.id}`, { method: 'DELETE', query: { apagar: b.erase ? 1 : undefined } }),
    onSuccess: () => qc.invalidateQueries(),
  });
}

// ------------------------------------------------------------------ LGPD: consents, health data, account
export type ConsentPurpose = 'terms' | 'health' | 'ai';
export type Consents = {
  current: Record<ConsentPurpose, { granted: boolean; version: string | null; at: string | null }>;
  history: { purpose: ConsentPurpose; version: string; granted: number; at: string }[];
};
export const useConsents = () => useQuery({ queryKey: ['consents'], queryFn: () => api<Consents>('/me/consents') });
export function useSetConsent() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (b: { purpose: ConsentPurpose; granted: boolean }) => api<Pick<Consents, 'current'>>(`/me/consents/${b.purpose}`, { method: 'PUT', json: { granted: b.granted } }),
    onSuccess: () => inv(['consents']),
  });
}
export function useDeleteHealthData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ ok: true; deleted: Record<string, number> }>('/me/health-data', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries(),
  });
}
/** Deletes the account on the server, then forgets the session on this phone. */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (password: string) => api<{ ok: true }>('/me', { method: 'DELETE', json: { password } }),
    onSuccess: async () => { await setSession(null); qc.clear(); },
  });
}
export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: () => api<DeviceSession[]>('/auth/sessions') });
export function useRevokeSession() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: string) => api<void>(`/auth/sessions/${id}`, { method: 'DELETE' }), onSuccess: () => inv(['sessions']) });
}
export function useRevokeOtherSessions() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: () => api<{ closed: number }>('/auth/sessions/revoke-others', { method: 'POST' }), onSuccess: () => inv(['sessions']) });
}
export const useSendEmailCode = () => useMutation({ mutationFn: () => api<{ ok: true; verified: boolean }>('/auth/email/send-code', { method: 'POST' }) });
export function useVerifyEmail() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (code: string) => api<{ ok: true }>('/auth/email/verify', { method: 'POST', json: { code } }), onSuccess: () => inv(qk.me) });
}

export function useUpdateProfile() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Partial<Pick<Profile, 'displayName' | 'username' | 'bio' | 'city' | 'modalities' | 'showLevel' | 'showStreak'>>) => api<Profile>('/me/profile', { method: 'PATCH', json: b }), onSuccess: () => inv(qk.me, ['feed'], ['user']) });
}
export function useUpdatePersonal() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown>) => api<Profile>('/me/personal', { method: 'PATCH', json: b }), onSuccess: () => inv(qk.me) });
}
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: Record<string, unknown>) => api<Profile>('/me/settings', { method: 'PATCH', json: b }),
    // Appearance changes show at once; the server answer confirms them.
    onMutate: (b) => {
      const look = Object.fromEntries(Object.entries(b).filter(([k]) => k === 'theme' || k === 'colorTheme'));
      if (Object.keys(look).length) qc.setQueryData<Me>(qk.me, (old) => (old ? { ...old, profile: { ...old.profile, ...look } } : old));
    },
    onSuccess: (profile) => qc.setQueryData<Me>(qk.me, (old) => (old ? { ...old, profile } : old)),
  });
}
export function useUploadAvatar() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async (a: { uri: string; mimeType?: string | null; fileName?: string | null }) => {
      const form = new FormData();
      await addFile(form, 'photo', a.uri, a.fileName ?? 'avatar.jpg', a.mimeType ?? 'image/jpeg');
      return api<Profile>('/me/avatar', { method: 'POST', form });
    },
    onSuccess: () => inv(qk.me, ['feed'], ['user'], qk.todayOn),
  });
}
export function useRemoveAvatar() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: () => api<Profile>('/me/avatar', { method: 'DELETE' }), onSuccess: () => inv(qk.me, ['feed'], ['user']) });
}
export const useChangePassword = () => useMutation({ mutationFn: (b: { current: string; next: string; confirm: string; signOutOthers?: boolean }) => api<{ ok: true; sessionsClosed: number }>('/me/password', { method: 'POST', json: b }) });
export function useOnboarding() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown>) => api<Profile>('/me/onboarding', { method: 'POST', json: b }), onSuccess: () => inv(qk.me, qk.plan, qk.nutrition) });
}
export const useInvite = (code: string) => useQuery({ queryKey: ['invite', code], queryFn: () => api<{ pro_id: number; name: string; initials: string; tone: string; title: string }>(`/me/invite/${code}`), enabled: code.length >= 6, retry: false });
export const useUsernameAvailable = (u: string, enabled: boolean) => useQuery({ queryKey: ['username', u], queryFn: () => api<{ available: boolean }>('/me/username-available', { query: { u } }), enabled });

// ------------------------------------------------------------------ feed & posts
export const useFeed = (filter = 'following') => useQuery({ queryKey: qk.feed(filter), queryFn: () => api<Post[]>('/feed', { query: { filter } }) });
export const usePost = (id: number) => useQuery({ queryKey: qk.post(id), queryFn: () => api<Post>(`/posts/${id}`) });
/** People by name or @username (at least 2 letters). */
export const useSearchUsers = (q: string) => useQuery({ queryKey: ['searchUsers', q], enabled: q.length >= 2, queryFn: () => api<import('./types').UserCard[]>('/users', { query: { q } }) });
export const useSuggestedUsers = () => useQuery({ queryKey: ['suggestedUsers'], queryFn: () => api<import('./types').UserCard[]>('/users/suggested') });
export const useTodayOn = () => useQuery({ queryKey: qk.todayOn, queryFn: () => api<TodayOn[]>('/today-on') });

async function postForm(b: { title?: string; body?: string; activityId?: number; media?: { uri: string; mimeType?: string | null; fileName?: string | null }[]; removeMediaIds?: number[] }) {
  const form = new FormData();
  if (b.title !== undefined) form.append('title', b.title);
  if (b.body !== undefined) form.append('body', b.body);
  if (b.activityId) form.append('activityId', String(b.activityId));
  if (b.removeMediaIds) form.append('removeMediaIds', JSON.stringify(b.removeMediaIds));
  for (const [i, m] of (b.media ?? []).entries()) await addFile(form, 'media', m.uri, m.fileName ?? `foto-${i}.jpg`, m.mimeType ?? 'image/jpeg');
  return form;
}
export function useCreatePost() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: async (b: Parameters<typeof postForm>[0]) => api<Post>('/posts', { method: 'POST', form: await postForm(b) }), onSuccess: () => inv(['feed'], ['userPosts'], ['userMedia']) });
}
export function useEditPost(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: async (b: Parameters<typeof postForm>[0]) => api<Post>(`/posts/${id}`, { method: 'PATCH', form: await postForm(b) }), onSuccess: () => inv(['feed'], qk.post(id), ['userPosts'], ['userMedia']) });
}
export function useDeletePost() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/posts/${id}`, { method: 'DELETE' }), onSuccess: () => inv(['feed'], ['userPosts'], ['userMedia']) });
}
/** "Tá on" toggle with optimistic update across every feed list. */
export function useToggleLike() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { id: number; liked: boolean }) => api<Post>(`/posts/${p.id}/like`, { method: p.liked ? 'DELETE' : 'POST' }),
    onMutate: async (p) => {
      const patch = (post: Post) => (post.id === p.id ? { ...post, liked: !p.liked, likes: post.likes + (p.liked ? -1 : 1) } : post);
      qc.setQueriesData<Post[]>({ queryKey: ['feed'] }, (l) => l?.map(patch));
      qc.setQueriesData<Post[]>({ queryKey: ['userPosts'] }, (l) => l?.map(patch));
      qc.setQueryData<Post>(qk.post(p.id), (x) => (x ? patch(x) : x));
    },
    onSettled: () => { qc.invalidateQueries({ queryKey: ['feed'] }); qc.invalidateQueries({ queryKey: ['userPosts'] }); },
  });
}
export const useComments = (postId: number) => useQuery({ queryKey: qk.comments(postId), queryFn: () => api<Comment[]>(`/posts/${postId}/comments`) });
export function useAddComment(postId: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (body: string) => api<Comment>(`/posts/${postId}/comments`, { method: 'POST', json: { body } }), onSuccess: () => inv(qk.comments(postId), ['feed'], qk.post(postId)) });
}
export function useEditComment(postId: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (c: { id: number; body: string }) => api<Comment>(`/comments/${c.id}`, { method: 'PATCH', json: { body: c.body } }), onSuccess: () => inv(qk.comments(postId)) });
}
export function useDeleteComment(postId: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/comments/${id}`, { method: 'DELETE' }), onSuccess: () => inv(qk.comments(postId), ['feed'], qk.post(postId)) });
}

// ------------------------------------------------------------------ people
export const useUser = (id: number) => useQuery({ queryKey: qk.user(id), queryFn: () => api<PublicProfile>(`/users/${id}`) });
export const useUserPosts = (id: number) => useQuery({ queryKey: qk.userPosts(id), queryFn: () => api<Post[]>(`/users/${id}/posts`) });
export const useUserMedia = (id: number) => useQuery({ queryKey: qk.userMedia(id), queryFn: () => api<{ id: number; url: string; type: string; postId: number }[]>(`/users/${id}/media`) });
export const useUserSummary = (id: number) => useQuery({ queryKey: qk.userSummary(id), queryFn: () => api<UserSummary>(`/users/${id}/summary`) });
export function useFollow(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (following: boolean) => api(`/users/${id}/follow`, { method: following ? 'DELETE' : 'POST' }), onSuccess: () => inv(qk.user(id), qk.me, ['feed'], qk.todayOn) });
}

// ------------------------------------------------------------------ training
export const usePlan = () => useQuery({ queryKey: qk.plan, queryFn: () => api<Plan>('/plan') });
export const usePlanWeek = (start?: string) => useQuery({ queryKey: qk.week(start), queryFn: () => api<PlanWeek>('/plan/week', { query: { start } }) });
export const useWorkout = (id: number) => useQuery({ queryKey: qk.workout(id), queryFn: () => api<Workout>(`/workouts/${id}`), enabled: id > 0 });
export const useSession = (workoutId: number) => useQuery({ queryKey: qk.session(workoutId), queryFn: () => api<SetLog[]>(`/workouts/${workoutId}/session`), enabled: workoutId > 0 });
export const useStrength = () => useQuery({ queryKey: ['strength'], queryFn: () => api<StrengthRow[]>('/strength') });
export const useExerciseStats = (exerciseId: number) => useQuery({ queryKey: ['exercise-stats', exerciseId], queryFn: () => api<ExerciseStats>(`/exercises/${exerciseId}/stats`), enabled: exerciseId > 0 });
export const useLastSets = (exerciseId: number) => useQuery({ queryKey: qk.last(exerciseId), queryFn: () => api<LastSets>(`/exercises/${exerciseId}/last`), enabled: exerciseId > 0 });
export function useLogSet(workoutId: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: { workoutItemId: number; setNumber: number; reps?: number | null; loadKg?: number | null; done: boolean }) => api('/sets', { method: 'PUT', json: b }), onSuccess: () => inv(qk.session(workoutId), qk.workout(workoutId), qk.plan, ['strength'], ['exercise-stats']) });
}
export const useExercises = (q = '', group?: string) => useQuery({ queryKey: qk.exercises(q, group), queryFn: () => api<Exercise[]>('/exercises', { query: { q, group } }) });
export const useExerciseGroups = () => useQuery({ queryKey: ['exerciseGroups'], queryFn: () => api<string[]>('/exercises/groups') });
export const useExercise = (id: number) => useQuery({ queryKey: qk.exercise(id), queryFn: () => api<Exercise>(`/exercises/${id}`), enabled: id > 0 });
export function useSaveExercise() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Partial<Exercise> & { id?: number }) => (b.id ? api<Exercise>(`/exercises/${b.id}`, { method: 'PATCH', json: b }) : api<Exercise>('/exercises', { method: 'POST', json: b })), onSuccess: () => inv(['exercises']) });
}
export function useDeleteExercise() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (p: { id: number; force?: boolean }) => api<void>(`/exercises/${p.id}`, { method: 'DELETE', query: { force: p.force ? 1 : undefined } }), onSuccess: () => inv(['exercises'], ['workout'], qk.plan) });
}
export function useSaveWorkout() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown> & { id?: number }) => (b.id ? api<Workout>(`/workouts/${b.id}`, { method: 'PATCH', json: b }) : api<Workout>('/workouts', { method: 'POST', json: b })), onSuccess: (w) => inv(qk.plan, qk.workout(w.id)) });
}
export function useDeleteWorkout() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/workouts/${id}`, { method: 'DELETE' }), onSuccess: () => inv(qk.plan) });
}
export function useWorkoutItems(workoutId: number) {
  const qc = useQueryClient();
  const set = (w: Workout) => { qc.setQueryData(qk.workout(workoutId), w); qc.invalidateQueries({ queryKey: qk.plan }); };
  return {
    add: useMutation({ mutationFn: (b: { exerciseId: number; sets?: number; reps?: string; restSeconds?: number; targetLoadKg?: number | null; setPlan?: SetPlan | null }) => api<Workout>(`/workouts/${workoutId}/items`, { method: 'POST', json: b }), onSuccess: set }),
    update: useMutation({ mutationFn: (b: { id: number; sets?: number; reps?: string; restSeconds?: number; targetLoadKg?: number | null; setPlan?: SetPlan | null }) => api<Workout>(`/workout-items/${b.id}`, { method: 'PATCH', json: b }), onSuccess: set }),
    remove: useMutation({ mutationFn: (id: number) => api<Workout>(`/workout-items/${id}`, { method: 'DELETE' }), onSuccess: set }),
    reorder: useMutation({ mutationFn: (itemIds: number[]) => api<Workout>(`/workouts/${workoutId}/reorder`, { method: 'POST', json: { itemIds } }), onSuccess: set }),
  };
}
export const useActivities = (type?: string) => useQuery({ queryKey: qk.activities(type), queryFn: () => api<Activity[]>('/activities', { query: { type } }) });
export const useActivity = (id: number) => useQuery({ queryKey: qk.activity(id), queryFn: () => api<Activity>(`/activities/${id}`), enabled: id > 0 });
export function useCreateActivity() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown>) => api<Activity>('/activities', { method: 'POST', json: b }), onSuccess: () => inv(['activities'], ['progress'], qk.me, qk.plan, ['week'], qk.challenges, qk.achievements) });
}
export function useUpdateActivity(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown>) => api<Activity>(`/activities/${id}`, { method: 'PATCH', json: b }), onSuccess: () => inv(qk.activity(id), ['activities']) });
}
export function useDeleteActivity() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }), onSuccess: () => inv(['activities'], ['progress'], qk.me, ['feed']) });
}

// ------------------------------------------------------------------ nutrition
export const useNutrition = () => useQuery({ queryKey: qk.nutrition, queryFn: () => api<NutritionDay>('/nutrition/day') });
export function useToggleMeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { id: number; done: boolean }) => api(`/meals/${p.id}/done`, { method: 'PUT', json: { done: p.done } }),
    onMutate: (p) => qc.setQueryData<NutritionDay>(qk.nutrition, (d) => (d ? { ...d, meals: d.meals.map((m) => (m.id === p.id ? { ...m, done: p.done } : m)) } : d)),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.nutrition }),
  });
}
export function useSaveMeal() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Record<string, unknown> & { id?: number }) => (b.id ? api(`/meals/${b.id}`, { method: 'PATCH', json: b }) : api('/meals', { method: 'POST', json: b })), onSuccess: () => inv(qk.nutrition) });
}
export function useDeleteMeal() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/meals/${id}`, { method: 'DELETE' }), onSuccess: () => inv(qk.nutrition) });
}
export function useWater() {
  const inv = useInvalidate();
  return {
    add: useMutation({ mutationFn: (ml: number) => api('/water', { method: 'POST', json: { ml } }), onSuccess: () => inv(qk.nutrition) }),
    undo: useMutation({ mutationFn: () => api<void>('/water/last', { method: 'DELETE' }), onSuccess: () => inv(qk.nutrition) }),
  };
}

// ------------------------------------------------------------------ progress & gamification
export const useProgress = (period: 'week' | 'month' | 'year') => useQuery({ queryKey: qk.progress(period), queryFn: () => api<Progress>('/progress', { query: { period } }) });
export const useMeasurements = () => useQuery({ queryKey: qk.measurements, queryFn: () => api<Measurement[]>('/measurements') });
export function useSaveMeasurement() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Partial<Measurement> & { id?: number }) => (b.id ? api<Measurement>(`/measurements/${b.id}`, { method: 'PATCH', json: b }) : api<Measurement>('/measurements', { method: 'POST', json: b })), onSuccess: () => inv(qk.measurements, ['progress']) });
}
export function useDeleteMeasurement() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/measurements/${id}`, { method: 'DELETE' }), onSuccess: () => inv(qk.measurements, ['progress']) });
}
export const useAchievements = () => useQuery({ queryKey: qk.achievements, queryFn: () => api<Achievements>('/achievements') });
export const useChallenges = () => useQuery({ queryKey: qk.challenges, queryFn: () => api<Challenge[]>('/challenges') });
export function useJoinChallenge() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (p: { id: number; join: boolean }) => api(`/challenges/${p.id}/join`, { method: p.join ? 'POST' : 'DELETE' }), onSuccess: () => inv(qk.challenges) });
}
export const useRanking = (id: number) => useQuery({ queryKey: ['ranking', id], queryFn: () => api<{ position: number; name: string; progressKm: number; me: boolean }[]>(`/challenges/${id}/ranking`), enabled: id > 0 });

// ------------------------------------------------------------------ messages & AI
export const useConversations = () => useQuery({ queryKey: qk.conversations, queryFn: () => api<Conversation[]>('/conversations') });
export const useUnread = () => useQuery({ queryKey: qk.unread, queryFn: () => api<{ unread: number }>('/unread-count'), refetchInterval: 30_000 });
export const useThread = (id: number) => useQuery({ queryKey: qk.thread(id), queryFn: () => api<Thread>(`/conversations/${id}`), enabled: id > 0, refetchInterval: 10_000 });
export function useSendMessage(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: { body: string; attachment?: Record<string, unknown> }) => api(`/conversations/${id}/messages`, { method: 'POST', json: b }), onSuccess: () => inv(qk.thread(id), qk.conversations) });
}
export const useOpenConversation = () => useMutation({ mutationFn: (userId: number) => api<{ id: number }>(`/conversations/with/${userId}`, { method: 'POST' }) });
export const useAiConversation = () => useQuery({ queryKey: qk.ai, queryFn: () => api<{ id: number; provider: string; voice: boolean; needsConsent: boolean; usage: { used: number; limit: number } | null; messages: AiMessage[] }>('/ai/conversation') });
export function useAskAi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (q: string | { content: string; voice?: boolean }) => api<{ user: AiMessage; assistant: AiMessage }>('/ai/messages', { method: 'POST', json: typeof q === 'string' ? { content: q } : q }),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.ai }),
  });
}
export function useClearAi() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: () => api<void>('/ai/conversation', { method: 'DELETE' }), onSuccess: () => inv(qk.ai) });
}

// ------------------------------------------------------------------ professional
export const useProClients = () => useQuery({ queryKey: ['proClients'], queryFn: () => api<ProClient[]>('/pro/clients') });
export const useProClient = (id: number) => useQuery({ queryKey: ['proClient', id], queryFn: () => api<ProClientDetail>(`/pro/clients/${id}`), enabled: id > 0 });
export function useAddCoachKind(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (kind: CoachKind) => api<ProClientDetail>(`/pro/clients/${id}/kinds`, { method: 'POST', json: { kind } }), onSuccess: () => inv(['proClient', id], ['proClients']) });
}
export function useSaveDiet(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: { targets: DietTargets; meals: { id?: number; time: string; name: string; foods: MealFood[] }[] }) => api<ProClientDetail>(`/pro/clients/${id}/diet`, { method: 'PUT', json: b }), onSuccess: () => inv(['proClient', id], ['proClients'], qk.nutrition) });
}
export const useDietTemplates = (enabled = true) => useQuery({ queryKey: ['dietTemplates'], queryFn: () => api<DietTemplate[]>('/pro/diet-templates'), enabled });
export const useDietTemplate = (id: number) => useQuery({ queryKey: ['dietTemplate', id], queryFn: () => api<DietTemplate>(`/pro/diet-templates/${id}`), enabled: id > 0 });
export function useSaveDietTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...b }: DietTemplateBody & { id?: number }) => api<DietTemplate>(id ? `/pro/diet-templates/${id}` : '/pro/diet-templates', { method: id ? 'PUT' : 'POST', json: b }),
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['dietTemplates'] }); qc.setQueryData(['dietTemplate', t.id], t); },
  });
}
export function useDeleteDietTemplate() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => api<void>(`/pro/diet-templates/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['dietTemplates'] }) });
}
export const useWorkoutTemplates = (enabled = true) => useQuery({ queryKey: ['workoutTemplates'], queryFn: () => api<{ mine: WorkoutTemplate[]; starters: WorkoutTemplate[] }>('/pro/workout-templates'), enabled });
export const useWorkoutTemplate = (id: number) => useQuery({ queryKey: ['workoutTemplate', id], queryFn: () => api<WorkoutTemplate>(`/pro/workout-templates/${id}`), enabled: id > 0 });
type WorkoutTemplateBody = { name?: string; description?: string; level?: string; fromKey?: string; fromId?: number; fromClientId?: number };
export function useSaveWorkoutTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...b }: WorkoutTemplateBody & { id?: number }) => api<WorkoutTemplate>(id ? `/pro/workout-templates/${id}` : '/pro/workout-templates', { method: id ? 'PATCH' : 'POST', json: b }),
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['workoutTemplates'] }); qc.setQueryData(['workoutTemplate', t.id], t); },
  });
}
export function useDeleteWorkoutTemplate() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => api<void>(`/pro/workout-templates/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['workoutTemplates'] }) });
}
export function useApplyWorkoutTemplate() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (b: { clientId: number; templateId?: number; key?: string; replace: boolean }) => api<{ created: number }>('/pro/workout-templates/apply', { method: 'POST', json: b }),
    onSuccess: (_r, b) => inv(['proClient', b.clientId], ['proClients']),
  });
}
export const useFoods = (q: string) => useQuery({ queryKey: ['foods', q], queryFn: () => api<Food[]>(`/foods?q=${encodeURIComponent(q)}`) });
export function useCreateFood() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Omit<Food, 'id' | 'mine'>) => api<Food>('/foods', { method: 'POST', json: b }), onSuccess: () => inv(['foods']) });
}
export const useProDashboard = () => useQuery({ queryKey: ['proDashboard'], queryFn: () => api<ProDashboard>('/pro/dashboard') });
export function useSaveProProfile() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: ProProfile) => api<ProProfile>('/me/pro-profile', { method: 'PATCH', json: b }), onSuccess: () => inv(qk.me) });
}

// ------------------------------------------------------------------ recipes and meal options
export const useRecipes = (q = '', category = '', favorites = false) => useQuery({ queryKey: ['recipes', q, category, favorites], queryFn: () => api<Recipe[]>(`/recipes?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}${favorites ? '&favorites=1' : ''}`) });
export const useRecipeSuggestion = () => useQuery({ queryKey: ['recipes', 'suggestion'], queryFn: () => api<RecipeSuggestion>('/recipes/suggestion') });
export function useFavoriteRecipe(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (on: boolean) => api<{ favorite: boolean }>(`/recipes/${id}/favorite`, { method: 'PUT', json: { on } }), onSuccess: () => inv(['recipes'], ['recipe', id]) });
}
export const useRecipe = (id: number) => useQuery({ queryKey: ['recipe', id], queryFn: () => api<Recipe>(`/recipes/${id}`), enabled: id > 0 });
export const useShopping = (kind: ShopKind) => useQuery({ queryKey: ['shopping', kind], queryFn: () => api<ShoppingList>('/nutrition/shopping', { query: { kind } }) });
/** Ticks show at once (the market has bad signal); the server copy follows. */
export function useShoppingActions(kind: ShopKind) {
  const qc = useQueryClient();
  const key = ['shopping', kind];
  const done = () => qc.invalidateQueries({ queryKey: key });
  return {
    check: useMutation({
      mutationFn: (b: { key: string; on: boolean }) => api<{ checked: string[] }>(`/nutrition/shopping/${kind}/check`, { method: 'PUT', json: b }),
      onMutate: (b) => qc.setQueryData<ShoppingList>(key, (l) => l && { ...l, checked: b.on ? [...new Set([...l.checked, b.key])] : l.checked.filter((k) => k !== b.key) }),
      onError: done,
    }),
    add: useMutation({ mutationFn: (name: string) => api<{ key: string }>(`/nutrition/shopping/${kind}/custom`, { method: 'POST', json: { name } }), onSuccess: done }),
    remove: useMutation({ mutationFn: (k: string) => api<void>(`/nutrition/shopping/${kind}/custom/${encodeURIComponent(k)}`, { method: 'DELETE' }), onSuccess: done }),
    save: useMutation({ mutationFn: () => api<{ savedAt: string; checked: number }>(`/nutrition/shopping/${kind}/save`, { method: 'POST' }), onSuccess: done }),
    reset: useMutation({ mutationFn: () => api<{ ok: true }>(`/nutrition/shopping/${kind}/reset`, { method: 'POST' }), onSuccess: done }),
  };
}
export const useFasting = () => useQuery({ queryKey: ['fasting'], queryFn: () => api<Fasting>('/fasting') });
export function useFastActions() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ['fasting'] });
  return {
    start: useMutation({ mutationFn: (b: { hours: number; startAt?: string }) => api<Fast>('/fasting', { method: 'POST', json: b }), onSuccess: done }),
    move: useMutation({ mutationFn: (b: { id: number; startAt?: string; plannedEnd?: string }) => api<Fast>(`/fasting/${b.id}`, { method: 'PATCH', json: { startAt: b.startAt, plannedEnd: b.plannedEnd } }), onSuccess: done }),
    end: useMutation({ mutationFn: (id: number) => api<Fast>(`/fasting/${id}/end`, { method: 'POST' }), onSuccess: done }),
    cancel: useMutation({ mutationFn: (id: number) => api<void>(`/fasting/${id}`, { method: 'DELETE' }), onSuccess: done }),
  };
}
export const useReminders = () => useQuery({ queryKey: ['reminders'], queryFn: () => api<ReminderSettings>('/reminders') });
export function useSaveReminders() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: Partial<ReminderSettings>) => api<ReminderSettings>('/reminders', { method: 'PUT', json: b }), onSuccess: (s) => qc.setQueryData(['reminders'], s) });
}
export const useMealOptions = (mealId: number) => useQuery({ queryKey: ['meal-options', mealId], queryFn: () => api<MealOptions>(`/meals/${mealId}/options`), enabled: mealId > 0 });
export function useMealPhoto(mealId: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async (a: { uri: string; mimeType?: string | null; fileName?: string | null }) => {
      const form = new FormData();
      await addFile(form, 'photo', a.uri, a.fileName ?? 'prato.jpg', a.mimeType ?? 'image/jpeg');
      return api<{ photoUrl: string }>(`/meals/${mealId}/photo`, { method: 'POST', form });
    },
    onSuccess: () => inv(qk.nutrition),
  });
}
export function useCompleteMeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { id: number; done: boolean; optionId?: number | null; free?: boolean; freeNote?: string | null }) => api(`/meals/${p.id}/done`, { method: 'PUT', json: { done: p.done, optionId: p.optionId ?? null, free: !!p.free, freeNote: p.freeNote ?? null } }),
    onSettled: (_r, _e, p) => { qc.invalidateQueries({ queryKey: qk.nutrition }); qc.invalidateQueries({ queryKey: ['meal-options', p.id] }); },
  });
}

// ------------------------------------------------------------------ follow-up of a client (professional) and consultations
export const useClientOverview = (id: number) => useQuery({ queryKey: ['clientOverview', id], queryFn: () => api<ClientOverview>(`/pro/clients/${id}/overview`), enabled: id > 0 });
export const useClientProgress = (id: number) => useQuery({ queryKey: ['clientProgress', id], queryFn: () => api<Measurement[]>(`/pro/clients/${id}/progress`), enabled: id > 0 });
export function useSaveClientMeasure(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: Partial<Measurement>) => api<Measurement>(`/pro/clients/${id}/measurements`, { method: 'POST', json: b }), onSuccess: () => inv(['clientProgress', id]) });
}
export function useDeleteClientMeasure(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (mid: number) => api<void>(`/pro/clients/${id}/measurements/${mid}`, { method: 'DELETE' }), onSuccess: () => inv(['clientProgress', id]) });
}
export const useClientRoutine = (id: number, date?: string) => useQuery({ queryKey: ['clientRoutine', id, date ?? 'today'], queryFn: () => api<ClientRoutine>(`/pro/clients/${id}/routine`, { query: { date } }), enabled: id > 0 });
export const useClientFiles = (id: number) => useQuery({ queryKey: ['clientFiles', id], queryFn: () => api<ClientFile[]>(`/pro/clients/${id}/files`), enabled: id > 0 });
export function useUploadClientFile(id: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async (f: { uri: string; name: string; mime: string; kind: ClientFileKind; note: string; title?: string }) => {
      const form = new FormData();
      await addFile(form, 'file', f.uri, f.name, f.mime);
      form.append('kind', f.kind);
      form.append('note', f.note);
      if (f.title) form.append('name', f.title);
      return api<ClientFile>(`/pro/clients/${id}/files`, { method: 'POST', form });
    },
    onSuccess: () => inv(['clientFiles', id]),
  });
}
export function useResummarizeFile(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (fid: number) => api<ClientFile>(`/pro/clients/${id}/files/${fid}/summary`, { method: 'POST' }), onSuccess: () => inv(['clientFiles', id]) });
}
export function useDeleteClientFile(id: number) {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (fid: number) => api<void>(`/pro/clients/${id}/files/${fid}`, { method: 'DELETE' }), onSuccess: () => inv(['clientFiles', id]) });
}
export const useClientAi = (id: number) => useQuery({ queryKey: ['clientAi', id], queryFn: () => api<ClientAiMessage[]>(`/pro/clients/${id}/ai`), enabled: id > 0 });
export function useAskClientAi(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => api<ClientAiMessage[]>(`/pro/clients/${id}/ai`, { method: 'POST', json: { content } }),
    onSuccess: (msgs) => qc.setQueryData<ClientAiMessage[]>(['clientAi', id], (old) => [...(old ?? []), ...msgs]),
  });
}
export function useClearClientAi(id: number) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api<void>(`/pro/clients/${id}/ai`, { method: 'DELETE' }), onSuccess: () => qc.setQueryData(['clientAi', id], []) });
}
export const useConsultations = (clientId?: number) => useQuery({ queryKey: ['consultations', clientId ?? 'all'], queryFn: () => api<Consultation[]>('/consultations', { query: { clientId } }) });
export const useConsultPros = () => useQuery({ queryKey: ['consultPros'], queryFn: () => api<(import('./types').UserCard & { kinds: string[] })[]>('/consultations/pros') });
export const useSlots = (proId: number, date: string) => useQuery({ queryKey: ['slots', proId, date], queryFn: () => api<{ time: string; free: boolean }[]>('/consultations/slots', { query: { proId, date } }), enabled: proId > 0 && !!date });
export function useBookConsultation() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (b: { proId?: number; clientId?: number; startsAt: string; mode: ConsultMode; reason: string }) => api<Consultation>('/consultations', { method: 'POST', json: b }),
    onSuccess: () => inv(['consultations'], ['slots'], ['proDashboard']),
  });
}
export function useCancelConsultation() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<void>(`/consultations/${id}`, { method: 'DELETE' }), onSuccess: () => inv(['consultations'], ['slots'], ['proDashboard']) });
}
