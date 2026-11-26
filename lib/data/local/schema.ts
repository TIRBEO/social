import type {
  AppNotification,
  AuditEntry,
  ChatMessage,
  Community,
  Comment,
  EdgeKey,
  FollowRequest,
  Id,
  MailItem,
  Post,
  Prefs,
  Profile,
  Report,
  SessionRecord,
  User,
} from "../types";

export const SCHEMA_VERSION = 7;

/* The whole dataset lives under kv key "root" in one object store so a
   mutation is a single atomic write; media Blobs live separately. */
export type Dataset = {
  version: number;
  /* Lamport clock across every context sharing this browser store: each commit
     sets clock = max(local, disk) + 1, and stamped rows carry the clock they
     were written at so merges resolve per row, not per dataset. */
  clock: number;
  users: Record<Id, User>;
  profiles: Record<Id, Profile>;
  posts: Record<Id, Post>;
  comments: Record<Id, Comment>;
  follows: Record<EdgeKey, true>;
  followRequests: Record<EdgeKey, FollowRequest>;
  likes: Record<EdgeKey, true>;
  bookmarks: Record<EdgeKey, true>;
  blocks: Record<EdgeKey, true>;
  mutes: Record<EdgeKey, true>;
  notifications: AppNotification[];
  reports: Report[];
  sessions: SessionRecord[];
  auditLog: AuditEntry[];
  outbox: MailItem[];
  prefs: Record<Id, Prefs>;
  chatMessages: ChatMessage[];
  communities: Record<Id, Community>;
  communityMembers: Record<EdgeKey, true>;
  /* Deletion markers: a hard-deleted key gets one so the delete survives
     folds against mirrors that still hold a stale copy of the row. */
  tombstones: { store: string; key: Id; origin: string; clock: number }[];
};

export const DEFAULT_PREFS: Prefs = {
  notifyLikes: true,
  notifyComments: true,
  notifyReplies: true,
  notifyFollows: true,
  notifyReposts: true,
  notifyMentions: true,
};

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

type SeedProfile = Omit<
  Profile,
  "joinedAt" | "isPrivate" | "replyPolicy" | "mentionPolicy" | "followerIds" | "followingIds"
>;

const SEED_PEOPLE: SeedProfile[] = [
  { id: "u_you", username: "you", displayName: "You", bio: "New here.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-5&radius=50", location: "Kathmandu, Nepal", website: "tirbeo.app" },
  { id: "u_nova", username: "nova", displayName: "Nova Kapoor", bio: "Designing quiet interfaces. Coffee, cameras, long walks.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-47&radius=50", location: "Mumbai, India", website: "novakapoor.design" },
  { id: "u_milo", username: "milo", displayName: "Milo Chen", bio: "Frontend engineer. I break CSS so you don't have to.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-12&radius=50" },
  { id: "u_sana", username: "sana", displayName: "Sana Iqbal", bio: "Photographer. Chasing light in cities.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-32&radius=50", location: "Lahore, Pakistan", website: "sanaiqbal.photo" },
  { id: "u_theo", username: "theo", displayName: "Theo Almeida", bio: "Runner, baker, occasional poet.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-68&radius=50", location: "Lisbon, Portugal" },
  { id: "u_ada", username: "ada", displayName: "Ada Okafor", bio: "Product lead. Maps nerd. Building things that last.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-25&radius=50", location: "London, UK", website: "adaokafor.com" },
  { id: "u_ren", username: "ren", displayName: "Ren Tanaka", bio: "Synths, field recordings, and very loud cats.", avatarUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=trb-59&radius=50", location: "Tokyo, Japan", website: "rentanaka.jp" },
  { id: "u_sherrilynifill", username: "sherrilynifill", displayName: "Sherrilyn Ifill", bio: "Civil rights lawyer & law professor. Former President & Director-Counsel of the NAACP Legal Defense & Educational Fund, Inc. Posts are my own.", avatarUrl: "/avatars/sherrilynifill.jpg", location: "New York, NY", website: "naacpldf.org" },
  { id: "u_mahabirpun", username: "MahabirPun", displayName: "Mahabir Pun", bio: "Chairperson, National Innovation Center (राष्ट्रिय आविष्कार केन्द्र)", avatarUrl: "/avatars/mahabirpun.jpg", location: "Kathmandu, Nepal", website: "nic.org.np" },
  { id: "u_nepalpolicehq", username: "NepalPoliceHQ", displayName: "Nepal Police", bio: "Official account of Nepal Police.", avatarUrl: "/avatars/nepalpolicehq.png", location: "Kathmandu, Nepal", website: "nepalpolice.gov.np" },
  { id: "u_elonmusk", username: "elonmusk", displayName: "Elon Musk", bio: "CEO of X, Tesla, SpaceX.", avatarUrl: "/default-avatar.svg", location: "Austin, TX", website: "x.com" },
  { id: "u_cristiano", username: "Cristiano", displayName: "Cristiano Ronaldo", bio: "Footballer. Siuuu.", avatarUrl: "/avatars/cristiano.jpg", location: "Riyadh, Saudi Arabia", website: "cristianoronaldo.com" },
  { id: "u_narendramodi", username: "narendramodi", displayName: "Narendra Modi", bio: "Prime Minister of India.", avatarUrl: "/avatars/narendramodi.jpg", location: "New Delhi, India", website: "narendramodi.in" },
  { id: "u_kathmandupost", username: "kathmandupost", displayName: "Kathmandu Post", bio: "Nepal's leading English daily.", avatarUrl: "/avatars/kathmandupost.jpg", location: "Kathmandu, Nepal", website: "kathmandupost.com" },
  { id: "u_nepalcricket", username: "NepalCricket", displayName: "Nepal Cricket", bio: "Official account of Cricket Association of Nepal.", avatarUrl: "/avatars/nepalcricket.png", location: "Kathmandu, Nepal" },
  { id: "u_sandeep25", username: "Sandeep25", displayName: "Sandeep Lamichhane", bio: "Cricketer. Leg spinner.", avatarUrl: "/avatars/sandeep25.jpg", location: "Kathmandu, Nepal" },
  { id: "u_gaganthapa", username: "GaganThapa", displayName: "Gagan Thapa", bio: "Politician, Nepali Congress.", avatarUrl: "/avatars/gaganthapa.jpg", location: "Kathmandu, Nepal" },
];

const SEED_FOLLOW_EDGES: [string, string][] = [
  ["u_nova", "u_milo"], ["u_nova", "u_sana"],
  ["u_milo", "u_nova"], ["u_milo", "u_sana"], ["u_milo", "u_ada"],
  ["u_sana", "u_ren"],
  ["u_theo", "u_nova"], ["u_theo", "u_milo"], ["u_theo", "u_sana"],
  ["u_ada", "u_nova"], ["u_ada", "u_sana"],
  ["u_ren", "u_sana"], ["u_ren", "u_ada"], ["u_ren", "u_nova"],
  ["u_nova", "u_theo"], ["u_theo", "u_ren"], ["u_ada", "u_ren"], ["u_ren", "u_theo"],
  ["u_you", "u_sana"], ["u_you", "u_mahabirpun"], ["u_you", "u_kathmandupost"],
  ["u_mahabirpun", "u_you"], ["u_nepalpolicehq", "u_you"],
  ["u_sherrilynifill", "u_nova"], ["u_cristiano", "u_nova"], ["u_narendramodi", "u_nova"],
  ["u_nepalcricket", "u_sandeep25"], ["u_sandeep25", "u_nepalcricket"],
];

type SeedPost = {
  id: string; authorId: string; text: string; createdAt: string;
  imageUrl?: string; likeIds: string[]; commentIds: string[];
};

const SEED_POSTS: SeedPost[] = [
  { id: "p_1", authorId: "u_milo", text: "Shipped the new nav today. Zero layout shift on mobile — feels good.", createdAt: hoursAgo(1), likeIds: ["u_nova", "u_sana"], commentIds: ["c_1"] },
  { id: "p_2", authorId: "u_sana", text: "Golden hour over the harbour tonight.", imageUrl: "https://picsum.photos/seed/social-p2/900/600", createdAt: hoursAgo(3), likeIds: ["u_nova", "u_milo", "u_theo", "u_ada", "u_ren"], commentIds: ["c_2", "c_3"] },
  { id: "p_3", authorId: "u_nova", text: "Reminder: whitespace is a feature, not leftovers.", createdAt: hoursAgo(5), likeIds: ["u_milo", "u_ada"], commentIds: [] },
  { id: "p_4", authorId: "u_theo", text: "Morning run: 10k. Sourdough in the oven. Perfect day.", createdAt: hoursAgo(8), likeIds: ["u_nova"], commentIds: ["c_4"] },
  { id: "p_5", authorId: "u_ada", text: "Roadmap trimmed by a third. Doing less, better.", imageUrl: "https://picsum.photos/seed/social-p5/900/600", createdAt: hoursAgo(12), likeIds: ["u_nova", "u_theo", "u_ren"], commentIds: [] },
  { id: "p_6", authorId: "u_ren", text: "New patch designed from a field recording of rain on tin roofs. Link in bio.", createdAt: hoursAgo(16), likeIds: ["u_sana", "u_ada"], commentIds: ["c_5"] },
  { id: "p_7", authorId: "u_sana", text: "Street market at dawn. Every stall a portrait.", imageUrl: "https://picsum.photos/seed/social-p7/900/600", createdAt: hoursAgo(22), likeIds: ["u_nova", "u_milo", "u_theo"], commentIds: [] },
  { id: "p_8", authorId: "u_milo", text: "Hot take: dark mode should be the default everywhere.", createdAt: hoursAgo(26), likeIds: ["u_nova", "u_ren", "u_theo"], commentIds: ["c_6"] },
  { id: "p_9", authorId: "u_nova", text: "Prototype of the week: a feed that loads instantly and stays out of your way.", createdAt: hoursAgo(31), likeIds: ["u_ada"], commentIds: [] },
  { id: "p_10", authorId: "u_theo", text: "Baked cinnamon bread. It did not survive the afternoon.", imageUrl: "https://picsum.photos/seed/social-p10/900/600", createdAt: hoursAgo(40), likeIds: ["u_sana", "u_milo"], commentIds: [] },
  { id: "p_11", authorId: "u_ada", text: "Three cities, one suitcase, zero regrets.", createdAt: hoursAgo(48), likeIds: ["u_ren"], commentIds: [] },
  { id: "p_12", authorId: "u_ren", text: "Modular synth jam #42. The cat supervised.", imageUrl: "https://picsum.photos/seed/social-p12/900/600", createdAt: hoursAgo(55), likeIds: ["u_nova", "u_sana"], commentIds: [] },
  { id: "p_13", authorId: "u_sana", text: "Rain = reflections = free abstract photography.", imageUrl: "https://picsum.photos/seed/social-p13/900/600", createdAt: hoursAgo(60), likeIds: ["u_theo", "u_ada", "u_milo"], commentIds: [] },
  { id: "p_14", authorId: "u_milo", text: "Deleted 2,000 lines of CSS today. The app got better.", createdAt: hoursAgo(70), likeIds: ["u_nova", "u_ada"], commentIds: [] },
  { id: "p_15", authorId: "u_nova", text: "Weekend reading list: covers, not headlines.", createdAt: hoursAgo(80), likeIds: ["u_milo"], commentIds: [] },
];

const SEED_COMMENTS: Comment[] = [
  { id: "c_1", postId: "p_1", authorId: "u_nova", text: "That nav is buttery. Nice work.", createdAt: hoursAgo(1) },
  { id: "c_2", postId: "p_2", authorId: "u_milo", text: "The colors! Print this.", createdAt: hoursAgo(2) },
  { id: "c_3", postId: "p_2", authorId: "u_theo", text: "Where is this?", createdAt: hoursAgo(2) },
  { id: "c_4", postId: "p_4", authorId: "u_sana", text: "Save me a slice.", createdAt: hoursAgo(7) },
  { id: "c_5", postId: "p_6", authorId: "u_nova", text: "Listening now. Haunting in the best way.", createdAt: hoursAgo(15) },
  { id: "c_6", postId: "p_8", authorId: "u_ada", text: "Until someone forgets `color-scheme` and blinds me.", createdAt: hoursAgo(25) },
];

function emptyEdges(): Record<EdgeKey, true> {
  return {};
}

/* Demo accounts share one known password so the login screen can sign you in
   as them. Browser-local demo data — see lib/auth/crypto.ts for why the
   hashing here can never be called secure. The salt is a fixed string, not
   random: every tab's seed must hash identically or cross-tab merges treat
   the two seeds as diverged. */
export const DEMO_PASSWORD = "tirbeo-demo";

/* One seed dataset for every tab: u_you is a regular demo account (the same
   in all copies, so merges stay lossless). The acting user's own account is
   created through the real register flow. */
export const ROOT_USER_ID = "u_you";

const DEMO_SALT = "00112233445566778899aabbccddeeff";

export function buildSeedDataset(): Dataset {
  const users: Record<Id, User> = {};
  const profiles: Record<Id, Profile> = {};
  const follows = emptyEdges();
  const likes = emptyEdges();

  for (const p of SEED_PEOPLE) {
    const isRoot = p.id === ROOT_USER_ID;
    users[p.id] = {
      id: p.id,
      email: isRoot ? `${p.username}@local.tirbeo` : `${p.username}@tirbeo.app`,
      username: p.username,
      passHash: "",
      salt: DEMO_SALT,
      verified: true,
      role: isRoot ? "admin" : "user",
      demo: !isRoot,
    };
    profiles[p.id] = {
      ...p,
      joinedAt: hoursAgo(isRoot ? 24 * 30 : 24 * 90),
      isPrivate: false,
      replyPolicy: "everyone",
      mentionPolicy: "everyone",
      followerIds: [],
      followingIds: [],
    };
  }
  // u_you exists in the follow graph too so suggestions look alive.
  follows[`${"u_nova"}:${ROOT_USER_ID}` as EdgeKey] = true;
  profiles["u_nova"].followerIds.push(ROOT_USER_ID);
  profiles[ROOT_USER_ID].followingIds.push("u_nova");
  for (const [a, b] of SEED_FOLLOW_EDGES) {
    follows[`${a}:${b}` as EdgeKey] = true;
    profiles[a].followingIds.push(b);
    profiles[b].followerIds.push(a);
  }

  const posts: Record<Id, Post> = {};
  for (const sp of SEED_POSTS) {
    posts[sp.id] = {
      id: sp.id,
      authorId: sp.authorId,
      text: sp.text,
      imageUrl: sp.imageUrl,
      mediaIds: [],
      createdAt: sp.createdAt,
      visibility: "public",
      likeUserIds: [...sp.likeIds],
      commentIds: [...sp.commentIds],
    };
    for (const u of sp.likeIds) likes[`${sp.id}:${u}` as EdgeKey] = true;
  }

  const comments: Record<Id, Comment> = {};
  for (const c of SEED_COMMENTS) comments[c.id] = { ...c };

  const communities: Record<Id, Community> = {
    cmty_walks: { id: "cmty_walks", name: "Kathmandu Walks", about: "Routes, monsoon trails, and corner cafés.", ownerId: "u_sana", createdAt: hoursAgo(24 * 30) },
    cmty_dev: { id: "cmty_dev", name: "Nepal Dev Scene", about: "Ship talk for engineers building here.", ownerId: "u_milo", createdAt: hoursAgo(24 * 21) },
  };
  const communityMembers: Record<EdgeKey, true> = {
    "u_sana:cmty_walks": true, "u_you:cmty_walks": true, "u_nova:cmty_dev": true, "u_milo:cmty_dev": true,
  };

  return {
    version: SCHEMA_VERSION,
    clock: 0,
    users,
    profiles,
    posts,
    comments,
    follows,
    followRequests: {},
    likes,
    bookmarks: {},
    blocks: {},
    mutes: {},
    notifications: [],
    reports: [],
    sessions: [],
    auditLog: [],
    outbox: [],
    prefs: {},
    chatMessages: [],
    communities,
    communityMembers,
    tombstones: [],
  };
}

/* Sequential migrations run when a stored dataset predates SCHEMA_VERSION.
   Each step upgrades exactly one version down; keep them pure. */
type Migration = (db: Dataset) => Dataset;

const MIGRATIONS: Record<number, Migration> = {
  /* v7 re-seeds the extended demo profiles in case v6 ran before they were added. */
  6: (db) => {
    const seed = buildSeedDataset();
    for (const [id, prof] of Object.entries(seed.profiles)) {
      if (!db.profiles[id]) db.profiles[id] = prof;
    }
    for (const [id, usr] of Object.entries(seed.users)) {
      if (!db.users[id]) db.users[id] = usr;
    }
    for (const k of Object.keys(seed.follows)) {
      if (!db.follows[k as keyof typeof db.follows]) db.follows[k as keyof typeof db.follows] = true;
    }
    for (const id of Object.keys(seed.profiles)) {
      if (!db.profiles[id]) continue;
      const p = db.profiles[id];
      p.followerIds = Array.from(new Set([...(p.followerIds ?? []), ...seed.profiles[id].followerIds]));
      p.followingIds = Array.from(new Set([...(p.followingIds ?? []), ...seed.profiles[id].followingIds]));
    }
    return db;
  },
  /* v6 seeds the extended demo profiles (suggested accounts) and follow edges. */
  5: (db) => {
    const seed = buildSeedDataset();
    for (const [id, prof] of Object.entries(seed.profiles)) {
      if (!db.profiles[id]) db.profiles[id] = prof;
    }
    for (const [id, usr] of Object.entries(seed.users)) {
      if (!db.users[id]) db.users[id] = usr;
    }
    for (const k of Object.keys(seed.follows)) {
      if (!(db.follows as Record<string, true>)[k]) (db.follows as Record<string, true>)[k] = true;
    }
    // rebuild follower/following ids for any newly added profile
    for (const id of Object.keys(seed.profiles)) {
      if (!db.profiles[id]) continue;
      const p = db.profiles[id];
      p.followerIds = Array.from(new Set([...(p.followerIds ?? []), ...seed.profiles[id].followerIds]));
      p.followingIds = Array.from(new Set([...(p.followingIds ?? []), ...seed.profiles[id].followingIds]));
    }
    return db;
  },
  /* v5 added the optional onboardedAt profile flag only — nothing to rewrite,
     but the step must exist or v4 stores can't climb. */
  4: (db) => db,
  3: (db) => {
    const legacy = db as unknown as Partial<Dataset>;
    legacy.chatMessages ??= [];
    legacy.communities ??= {};
    legacy.communityMembers ??= {};
    return db;
  },
  2: (db) => {
    const legacy = db as unknown as { tombstones?: unknown };
    if (!Array.isArray(legacy.tombstones)) legacy.tombstones = [];
    db.version = 2;
    return db;
  },
  1: (db) => {
    const legacy = db as unknown as { rev?: number };
    db.clock = legacy.rev ?? 0;
    delete legacy.rev;
    return db;
  },
};

export function migrate(db: Dataset): Dataset {
  let current = db;
  while (current.version < SCHEMA_VERSION) {
    const step = MIGRATIONS[current.version];
    if (!step) throw new Error(`no migration from schema v${current.version}`);
    current = step(current);
    current.version += 1;
  }
  return current;
}
