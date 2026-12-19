export type UserCard = { id: number; name: string; username: string; initials: string; avatarUrl: string | null; avatarTone: string; level: string; proTitle: string | null; role: string };

export type Profile = {
  emailVerified: boolean;
  id: number; email: string; role: 'user' | 'pro'; displayName: string; fullName: string | null; username: string; initials: string; bio: string; city: string;
  avatarUrl: string | null; avatarTone: string; level: string; startLevel: string; focusModality: string | null; modalities: string[]; goals: string[]; trainingDays: number[]; reminderSlot: string | null;
  phone: string | null; birthDate: string | null; sex: string | null; heightCm: number | null; address: Record<string, string>;
  showLevel: boolean; showStreak: boolean; theme: 'light' | 'dark' | 'auto'; colorTheme: 'aurora' | 'brasa'; unitsDistance: 'km' | 'mi'; unitsWeight: 'kg' | 'lb';
  notifications: { reminders?: boolean; messages?: boolean; reactions?: boolean; news?: boolean }; privacy: 'public' | 'followers'; hideRouteEnds: boolean;
  weeklyGoal: number; proTitle: string | null; onboardingDone: boolean; passwordChangedAt: string | null; proProfile: ProProfile;
};

export type Me = {
  profile: Profile; counts: { followers: number; following: number; activities: number }; streakDays: number; weekStreak: { current: number; best: number };
  week: { done: number; goal: number; start: string; daily: WeekDay[] }; medals: number;
  coaches: { kind: 'training' | 'nutrition'; id: number; name: string; initials: string; tone: string; avatarUrl: string | null; title: string }[];
  subscription: { plan: string; status: string; trialEndsAt: string | null };
};

export type Activity = {
  id: number; userId: number; type: string; title: string; description: string; place: string; startedAt: string; durationS: number; distanceM: number | null;
  paceSPerKm: number | null; speedKmh: number | null; calories: number | null; elevationGainM: number | null; elevationMaxM: number | null; avgHr: number | null;
  setsCount: number | null; volumeKg: number | null; workoutId: number | null; visibility: string; isPr: boolean; prLabel: string | null; route: [number, number][] | null;
  completion: { done: number; total: number; missing: { name: string; setsDone: number; setsTarget: number }[] } | null;
  /** Only on GET /activities/:id: strength records set in this workout. */
  records?: { exercise: string; loadKg: number; reps: number | null; deltaKg: number | null }[];
};

export type Post = {
  id: number; kind: 'activity' | 'text' | 'achievement'; title: string; body: string; createdAt: string; updatedAt: string | null; author: UserCard; mine: boolean;
  activity: Activity | null; media: { id: number; url: string; type: string }[]; likes: number; liked: boolean; comments: number; achievement: { code: string; title: string; icon: string } | null;
};

export type Comment = { id: number; postId: number; body: string; createdAt: string; edited: boolean; mine: boolean; author: UserCard };

export type Exercise = { id: number; name: string; muscleGroup: string; category: string; equipment: string; description: string; instructions: string; mediaUrl: string | null; mediaFrames?: string[]; difficulty: string; mine: boolean; isLibrary: boolean };

export type WorkoutItem = { id: number; exerciseId: number; name: string; muscleGroup: string; equipment: string; mediaUrl: string | null; mediaFrames?: string[]; instructions: string; position: number; sets: number; reps: string; restSeconds: number; targetLoadKg: number | null; notes: string; setPlan?: SetPlan | null };
export type SetPlan = { reps: string; loadKg: number | null }[];

export type Workout = {
  id: number; letter: string | null; name: string; modality: string; weekday: number | null; estMinutes: number | null; notes: string; position: number; author: UserCard | null; byMe: boolean;
  exerciseCount: number; setCount: number; lastDoneAt: string | null; exercisesDoneToday: number; items?: WorkoutItem[]; doneThisWeek?: boolean; isToday?: boolean;
};

export type Plan = { coach: UserCard | null; weekNumber: number | null; totalWeeks: number; workouts: Workout[]; todayWeekday: number };

export type PlanSession = { id: number; modality: string; title: string; workoutId: number | null; blocks: { tag: string; title: string; detail: string; tone: string }[]; notes: string; estMinutes: number | null; done: boolean; status: 'done' | 'today' | 'missed' | 'next' };
export type PlanWeek = { start: string; days: { date: string; weekday: number; isToday: boolean; sessions: PlanSession[] }[]; coach: UserCard | null };

export type SetLog = { workoutItemId: number; setNumber: number; reps: number | null; loadKg: number | null; done: number };
/** One exercise in the Força overview: weekly best load over the last months. */
export type StrengthRow = { exerciseId: number; name: string; muscleGroup: string; mediaUrl: string | null; sessions: number; points: { date: string; maxLoad: number }[]; firstKg: number; lastKg: number; recordKg: number; lastDate: string; prevBestKg: number | null; newRecord: boolean };
export type ShopKind = 'week' | 'month';
export type ShopItem = { key: string; name: string; amount: string; detail: string | null; must: boolean; meals: string[]; custom?: boolean };
export type ShoppingList = {
  kind: ShopKind; days: number; hasPlan: boolean; count: number; checked: string[];
  groups: { name: string; hint: string | null; items: ShopItem[] }[];
  startedAt: string | null; savedAt: string | null; resetDue: boolean;
};
export type ReminderSettings = { water: boolean; waterEvery: number; waterFrom: string; waterTo: string; meals: boolean; mealLead: number; fasting: boolean; devices: number; publicKey: string };
export type Fast = { id: number; hours: number; startedAt: string; plannedEnd: string; endedAt: string | null; status: 'active' | 'scheduled' | 'done'; fastedMin: number; completed: boolean };
export type Fasting = { current: Fast | null; history: Fast[]; completedCount: number; hours: number[] };
export type ExerciseStats = { record: { loadKg: number; reps: number | null; date: string } | null; months: { month: string; maxLoad: number | null; maxReps: number | null }[]; weeks: { date: string; maxLoad: number | null; maxReps: number | null }[] };
export type LastSets = { date: string | null; sets: { setNumber: number; reps: number | null; loadKg: number | null }[]; previousWeekMaxKg?: number | null; bestKg?: number | null };

export type NutritionDay = {
  date: string; coach: UserCard | null; note: string; target: { kcal: number; proteinG: number; carbsG: number; fatG: number; waterMl: number } | null;
  eaten: { kcal: number; proteinG: number; carbsG: number; fatG: number }; waterMl: number; nextMealId: number | null; freeWeek?: FreeWeek;
  meals: { id: number; time: string; name: string; items: string; kcal: number; proteinG: number; carbsG: number; fatG: number; byMe: boolean; done: boolean; chosenTitle?: string | null; optionsCount?: number; photoUrl?: string | null; dishPhoto?: string | null; free?: boolean; freeNote?: string | null }[];
};

export type Measurement = { id: number; date: string; source: string; weightKg: number | null; bodyFatPct: number | null; muscleKg: number | null; fatKg: number | null; waterPct: number | null; waistCm: number | null; hipCm: number | null; armCm: number | null; thighCm: number | null;
  chestCm?: number | null; calfCm?: number | null; visceralFat?: number | null; bmrKcal?: number | null; authorId?: number | null; authorName?: string | null };

export type Records = { k1: { time: number; date: string } | null; k5: { time: number; date: string; id: number } | null; k10: { time: number; date: string } | null; half: { time: number; date: string } | null; longest: { m: number; date: string } | null };

export type Progress = {
  period: 'week' | 'month' | 'year'; from: string; to: string; total: number; delta: number; activeSeconds: number; streakDays: number; week: { done: number; goal: number };
  byType: { type: string; n: number }[]; buckets: { label: string; count: number; current: boolean }[]; measurements: Measurement[];
  pace: { series: { date: string; paceSPerKm: number | null }[]; avgNow: number | null; avgPrev: number | null }; records: Records; lastPr: { activityId: number; date: string; label: string } | null; level: LevelInfo;
};

export type Achievement = { code: string; title: string; icon: string; kind: 'medal' | 'badge'; earned: number; earned_at: string | null };
/** Game-style level: XP from workouts, minutes and achievements; a named phase every few levels. */
export type LevelInfo = { number: number; label: string; tier: string; tierIndex: number; nextTier: { name: string; level: number } | null; xp: number; levelStartXp: number; nextLevelXp: number };
export type Achievements = { level: LevelInfo; tiers: { name: string; from: number }[]; xpRules: { activity: number; perTenMinutes: number; achievement: number }; all: Achievement[] };
export type Challenge = { id: number; title: string; description: string; modality: string; goalKm: number; maxSessions: number | null; endsAt: string; physicalMedal: boolean; joined: boolean; progressKm: number; participants: number };

export type PublicProfile = UserCard & { bio: string; city: string; modalities: string[]; counts: { followers: number; following: number; activities: number }; isFollowing: boolean; isMe: boolean; mutual: UserCard[]; mutualCount: number; private: boolean };
export type UserSummary = { weekStart: string; weekEnd: string; week: { type: string; n: number; dist: number; dur: number; kcal: number; gain: number }[]; year: { type: string; n: number; dist: number; dur: number }[]; weekStreak: { current: number; best: number }; trophies: Achievement[]; records: Records };

export type Conversation = { id: number; isGroup: boolean; title: string; subtitle: string; isPro: boolean; other: UserCard | null; memberCount: number; unread: number; last: { body: string; mine: boolean; senderName?: string; createdAt: string } | null };
export type Message = { id: number; body: string; createdAt: string; mine: boolean; sender: UserCard; attachment: { type: 'workout' | 'link'; title: string; subtitle?: string; activityId?: number; workoutId?: number } | null };
export type Thread = { id: number; isGroup: boolean; title: string; others: UserCard[]; messages: Message[] };

export type AiCard =
  | { type: 'stats'; items: { label: string; value: string; delta?: string }[] }
  | { type: 'links'; items: { icon: string; title: string; subtitle: string; route: string }[] }
  | { type: 'actions'; items: { label: string; route?: string; kind: 'primary' | 'ghost' }[] }
  | { type: 'link'; label: string; route: string };
export type AiMessage = { id: number; role: 'user' | 'assistant'; content: string; cards: AiCard[]; provider: string; createdAt: string };

export type TodayOn = UserCard & { weekFrac: number; onToday: boolean };

export type ProService = { title: string; detail: string; priceCents: number; active: boolean; icons: string[] };
export type ProProfile = {
  areas?: string[]; registry?: { number?: string; uf?: string; fullName?: string; documentSent?: boolean }; specialties?: string[]; format?: 'online' | 'presencial' | 'ambos';
  city?: string; place?: string; slots?: number; years?: number; about?: string; services?: ProService[]; plan?: 'start' | 'pro' | 'equipe';
};
export type ProAlert = { client: UserCard; kind: 'stopped' | 'message' | 'record'; text: string; action: string; conversationId?: number; activityId?: number; postId?: number; liked?: boolean };
export type ProCaps = { training: boolean; nutrition: boolean };
export type ProDashboard = {
  caps: ProCaps; consultations?: { id: number; startsAt: string; mode: ConsultMode; reason: string; client: UserCard; joinUrl: string | null }[];
  clientList: (UserCard & { lastActivity: string | null })[]; clients: number; active: number; trainedToday: number; plannedToday: number; weekWorkouts: number; weekPrs: number; alerts: ProAlert[];
  today: { id: number; type: string; title: string; who: string; time: string; durationS: number; distanceM: number | null; setsCount: number | null }[]; invite: string | null;
};

export type WeekDay = { date: string; count: number; types: string[]; isToday: boolean; isFuture: boolean };

export type Ingredient = { name: string; measure: string; grams: string; kcal: number; proteinG: number; carbsG: number; fatG: number; alt?: string };
export type Macros = { kcal: number; proteinG: number; carbsG: number; fatG: number };
export type Recipe = Macros & { id: number; name: string; category: string; minutes: number; difficulty: string; portion: string; tip: string; ingredients: Ingredient[]; steps: string[]; byLibrary: boolean; photoUrl?: string | null; inPlan?: boolean; planAuthor?: string | null; favorite?: boolean; planMeal?: { id: number; name: string; optionId: number; optionIndex: number } | null };
export type RecipeSuggestion = { recipe: Recipe; meal: string; coach: UserCard; swapFor: string | null } | null;
export type MealOption = Macros & { id: number | null; title: string; isDefault: boolean; recipeId: number | null; minutes: number | null; difficulty: string | null; items: string; ingredients: Ingredient[]; steps: string[]; photoUrl?: string | null; note?: string };
export type MealOptions = { meal: Macros & { id: number; time: string; name: string; note?: string }; coach: UserCard | null; options: MealOption[]; done: boolean; chosenOptionId: number | null; free?: boolean; freeNote?: string | null; freeWeek?: FreeWeek };

// ------------------------------------------------------------------ professional: prescribing
export type CoachKind = 'training' | 'nutrition';
export type ProClient = UserCard & { kinds: CoachKind[]; lastActivity: string | null; workouts: number; meals: number };
export type Food = { id: number; name: string; measure: string; grams: string; kcal: number; proteinG: number; carbsG: number; fatG: number; mine: boolean };
/** A food in a prescribed meal: values per portion, times qty portions. */
export type MealFood = { foodId: number | null; name: string; measure: string; grams: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number };
export type DietTargets = { kcal: number; proteinG: number; carbsG: number; fatG: number; waterMl: number; freeMeals?: number; note: string };
export type DietTemplateMeal = { time: string; name: string; foods: MealFood[] };
export type DietTemplate = {
  id: number; name: string; description: string; starter: boolean; mine: boolean; targets: DietTargets; meals: DietTemplateMeal[];
  mealCount: number; kcal: number; proteinG: number; carbsG: number; fatG: number;
};
export type ClientWeek = { start: string; workouts: number; workoutsGoal: number; meals: number; mealsGoal: number };
export type ClientOverview = {
  status: 'active' | 'cooling' | 'stopped' | 'new'; idleDays: number | null; lastActivity: string | null; lastTrain: string | null; lastMeal: string | null; since: string;
  weeks: ClientWeek[]; workoutsPerWeek: number; mealsPerDay: number; records: number;
  weight: { kg: number; date: string; changeKg: number | null; fromDate: string | null } | null;
  bodyFat: { pct: number; date: string } | null;
  files: { count: number; latest: { name: string; kind: ClientFileKind; createdAt: string }[] };
};
export type WorkoutTemplateWorkout = { id: number | null; letter: string | null; name: string; modality: string; exerciseCount: number; setCount: number; exercises: string[] };
export type WorkoutTemplate = { id: number | null; key: string | null; starter: boolean; name: string; description: string; level: string; workouts: WorkoutTemplateWorkout[] };
export type DietTemplateBody = { name: string; description: string; targets: DietTargets; meals: DietTemplateMeal[] };
export type ProClientDetail = {
  client: UserCard; kinds: CoachKind[]; caps: ProCaps; lastActivity: string | null;
  workouts: { id: number; letter: string | null; name: string; modality: string; weekday: number | null; byMe: boolean; authorName: string | null; exerciseCount: number; setCount: number; lastDoneAt: string | null }[];
  diet: { targets: DietTargets | null; authorName: string | null; byMe: boolean; meals: { id: number; time: string; name: string; items: string; kcal: number; proteinG: number; carbsG: number; fatG: number; byClient: boolean; foods: MealFood[]; optionsCount: number }[] };
};

// ------------------------------------------------------------------ follow-up: free meals, consultations, routine, attachments
export type FreeWeek = { used: number; allowed: number };
export type ConsultMode = 'video' | 'call' | 'presencial';
export type Consultation = {
  id: number; startsAt: string; minutes: number; mode: ConsultMode; reason: string; status: 'scheduled' | 'cancelled'; joinUrl: string | null;
  client: UserCard; pro: UserCard; mine: boolean; iAmPro: boolean;
};
export type ClientRoutine = {
  date: string; days: { date: string; trained: boolean; meals: number }[];
  activities: { id: number; type: string; title: string; place: string | null; time: string; durationS: number; distanceM: number | null; setsCount: number | null; isPr: boolean; prLabel: string | null; completion: { done: number; total: number } | null }[];
  planned: { title: string; minutes: number | null }[];
  meals: { id: number; time: string; name: string; kcal: number; done: boolean; free: boolean; freeNote: string | null; chosen: string | null; photoUrl: string | null }[];
  water: { ml: number; target: number }; freeWeek: FreeWeek;
};
export type ClientFileKind = 'exame' | 'bioimpedancia' | 'avaliacao' | 'outro';
export type ClientFile = { id: number; name: string; kind: ClientFileKind; note: string; url: string; mime: string; size: number; summary: string; provider: string; createdAt: string };
export type ClientAiMessage = { id: number; role: 'user' | 'assistant'; content: string; provider: string; createdAt: string };
