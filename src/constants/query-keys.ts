export const queryKeys = {
  auth: {
    session: ["auth", "session"] as const,
  },
  home: {
    all: ["home"] as const,
    categories: ["home", "categories"] as const,
  },
  courses: {
    all: ["courses"] as const,
    catalog: (filters: object = {}) => ["courses", "catalog", filters] as const,
    detail: (slug: string, authed = false) => ["courses", "detail", slug, authed ? "authed" : "anon"] as const,
  },
  curriculum: {
    byCourse: (courseId: string) => ["curriculum", courseId] as const,
  },
  teacher: {
    dashboard: ["teacher", "dashboard"] as const,
    courses: ["teacher", "courses"] as const,
    subjects: ["teacher", "subjects"] as const,
    navBadges: ["teacher", "nav-badges"] as const,
  },
  subjects: {
    all: ["subjects"] as const,
    menu: ["subjects", "menu"] as const,
    adminTree: ["subjects", "admin-tree"] as const,
    mine: ["subjects", "mine"] as const,
  },
  questionbank: {
    all: ["questionbank"] as const,
    program: (slug: string, authKey = "anon") =>
      ["questionbank", "program", slug, authKey] as const,
    questions: (programSlug: string, subtopicSlug: string, filters: object, authKey = "anon") =>
      ["questionbank", "questions", programSlug, subtopicSlug, filters, authKey] as const,
    admin: (programId?: string) => ["questionbank", "admin", programId ?? "all"] as const,
    practiceSession: (sessionId: string) => ["questionbank", "practice", sessionId] as const,
  },
  practiceExams: {
    all: ["practice-exams"] as const,
    admin: (programId?: string, courseId?: string) =>
      ["practice-exams", "admin", programId ?? "all", courseId ?? "all"] as const,
    program: (slug: string, authKey = "anon", courseId?: string) =>
      ["practice-exams", "program", slug, authKey, courseId ?? "shared"] as const,
    template: (programSlug: string, templateSlug: string, authKey = "anon") =>
      ["practice-exams", "template", programSlug, templateSlug, authKey] as const,
    history: (programSlug: string, authKey = "anon") =>
      ["practice-exams", "history", programSlug, authKey] as const,
    attempt: (attemptId: string) => ["practice-exams", "attempt", attemptId] as const,
    teacher: (programId?: string) =>
      ["practice-exams", "teacher", programId ?? "all"] as const,
    writtenSubmissions: (programId?: string, status = "PENDING", mode = "WRITTEN") =>
      ["practice-exams", "written-submissions", programId ?? "all", status, mode] as const,
  },
  keyConcepts: {
    all: ["key-concepts"] as const,
    admin: (programId?: string, courseId?: string) =>
      ["key-concepts", "admin", programId ?? "all", courseId ?? "all"] as const,
    teacher: (programId?: string) =>
      ["key-concepts", "teacher", programId ?? "all"] as const,
    program: (slug: string, authKey = "anon", courseId?: string) =>
      ["key-concepts", "program", slug, authKey, courseId ?? "shared"] as const,
    lesson: (programSlug: string, lessonSlug: string, authKey = "anon") =>
      ["key-concepts", "lesson", programSlug, lessonSlug, authKey] as const,
  },
  pastPapers: {
    all: ["past-papers"] as const,
    admin: (programId?: string, courseId?: string) =>
      ["past-papers", "admin", programId ?? "all", courseId ?? "all"] as const,
    teacher: (programId?: string) =>
      ["past-papers", "teacher", programId ?? "all"] as const,
    program: (slug: string, authKey = "anon", courseId?: string) =>
      ["past-papers", "program", slug, authKey, courseId ?? "shared"] as const,
    paper: (programSlug: string, paperSlug: string, authKey = "anon") =>
      ["past-papers", "paper", programSlug, paperSlug, authKey] as const,
    history: (programSlug: string, authKey = "anon") =>
      ["past-papers", "history", programSlug, authKey] as const,
    attempt: (attemptId: string) => ["past-papers", "attempt", attemptId] as const,
  },
  flashcards: {
    all: ["flashcards"] as const,
    admin: (programId?: string) => ["flashcards", "admin", programId ?? "all"] as const,
    teacher: (programId?: string) =>
      ["flashcards", "teacher", programId ?? "all"] as const,
    program: (slug: string, authKey = "anon") =>
      ["flashcards", "program", slug, authKey] as const,
    deck: (programSlug: string, deckSlug: string, authKey = "anon") =>
      ["flashcards", "deck", programSlug, deckSlug, authKey] as const,
  },
  assignments: {
    mine: ["assignments", "mine"] as const,
    byCourse: (courseId: string) => ["assignments", "course", courseId] as const,
    byProgram: (programId: string) => ["assignments", "program", programId] as const,
  },
  submissions: {
    mine: ["submissions", "mine"] as const,
    ungraded: ["submissions", "ungraded"] as const,
  },
  payments: {
    all: ["payments"] as const,
    myAccess: ["payments", "access", "mine"] as const,
    programAccess: (programSlug: string) => ["payments", "access", "program", programSlug] as const,
  },
  mcq: {
    all: ["mcq"] as const,
    admin: (courseId?: string, programId?: string) =>
      ["mcq", "admin", courseId ?? "all", programId ?? ""] as const,
    results: (examId: string) => ["mcq", "results", examId] as const,
    status: (id: string) => ["mcq", "status", id] as const,
    mine: ["mcq", "mine"] as const,
  },
  admin: {
    dashboard: ["admin", "dashboard"] as const,
    users: ["admin", "users"] as const,
    user: (id: string) => ["admin", "users", id] as const,
    courses: ["admin", "courses"] as const,
    course: (id: string) => ["admin", "courses", id] as const,
    coursePrograms: (id: string) => ["admin", "courses", id, "programs"] as const,
    courseUsedQuestions: (id: string, ignoreResourceId?: string) =>
      ["admin", "courses", id, "used-questions", ignoreResourceId ?? "none"] as const,
    courseLearnQuestionbank: (id: string) =>
      ["courses", id, "learn-questionbank"] as const,
    courseQuestionbankItems: (id: string) =>
      ["admin", "courses", id, "questionbank-items"] as const,
    categories: ["admin", "categories"] as const,
    subjects: ["admin", "subjects"] as const,
    payments: ["admin", "payments"] as const,
    enrollments: (filters: object = {}) => ["admin", "enrollments", filters] as const,
    reviews: (filters: object = {}) => ["admin", "reviews", filters] as const,
    settings: ["admin", "settings"] as const,
    support: ["admin", "support"] as const,
    navBadges: ["admin", "nav-badges"] as const,
  },
  student: {
    dashboard: ["student", "dashboard"] as const,
    courses: ["student", "courses"] as const,
    submissions: ["student", "submissions"] as const,
    notifications: ["student", "notifications"] as const,
    payments: ["student", "payments"] as const,
    profile: ["student", "profile"] as const,
    assignments: (courseId: string) => ["student", "assignments", courseId] as const,
    myAssignments: ["student", "my-assignments"] as const,
    navBadges: ["student", "nav-badges"] as const,
  },
  liveClasses: {
    all: ["live-classes"] as const,
    mine: ["live-classes", "mine"] as const,
    staff: (query: object = {}) => ["live-classes", "staff", query] as const,
    course: (courseId: string) => ["live-classes", "course", courseId] as const,
    attendance: (id: string) => ["live-classes", "attendance", id] as const,
  },
} as const;
