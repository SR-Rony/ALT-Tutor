import { env } from "@/config";
import { mockAdminCourses } from "@/data/mock/admin-dashboard.mock";
import type {
  AdminCourse,
  CourseLevel,
  CourseStatus,
  PublishReadiness,
} from "@/types/admin-dashboard.types";
import type { CourseProgramLink } from "@/types/course.types";
import { sleep } from "@/utils";
import { apiClient } from "../api-client";

export type CourseLearnQuestionbank = {
  courseId: string;
  programs: Array<{
    id: string;
    name: string;
    slug: string;
    subject: { id: string; name: string; slug: string } | null;
    topics: Array<{
      id: string;
      title: string;
      slug: string;
      number: number;
      description: string | null;
      subtopics: Array<{
        id: string;
        title: string;
        slug: string;
        number: number;
        questionCount: number;
      }>;
    }>;
  }>;
};

export type CourseUpsertInput = {
  title: string;
  slug: string;
  description: string;
  summary?: string;
  thumbnail?: string;
  thumbnailPublicId?: string;
  promoVideoUrl?: string;
  promoVideoPublicId?: string;
  price?: number;
  regularPrice?: number | null;
  level?: CourseLevel;
  language?: string;
  outcomes?: string[];
  requirements?: string[];
  targetAudience?: string;
  hasCertificate?: boolean;
  lifetimeAccess?: boolean;
  accessDurationDays?: number | null;
  seoTitle?: string;
  seoDescription?: string;
  categoryId: string;
  teacherId?: string;
};

export const adminCoursesService = {
  async getAll(): Promise<AdminCourse[]> {
    if (env.useMockApi) {
      await sleep(250);
      return mockAdminCourses;
    }

    const response = await apiClient.get<AdminCourse[]>("/courses/admin/all");
    return response.data;
  },

  async getById(id: string): Promise<AdminCourse> {
    if (env.useMockApi) {
      await sleep(200);
      const course = mockAdminCourses.find((c) => c.id === id);
      if (!course) throw { message: "Course not found", status: 404 };
      return {
        ...course,
        readiness: {
          ready: Boolean(course.title && course.description),
          checks: [
            { id: "title", label: "Course title is set", ok: Boolean(course.title) },
            { id: "description", label: "Course description is set", ok: Boolean(course.description) },
          ],
        },
        chapters: [],
      };
    }

    const response = await apiClient.get<AdminCourse>(`/courses/manage/${id}`);
    return response.data;
  },

  async getReadiness(id: string): Promise<PublishReadiness> {
    if (env.useMockApi) {
      await sleep(100);
      return { ready: true, checks: [] };
    }
    const response = await apiClient.get<PublishReadiness>(`/courses/manage/${id}/readiness`);
    return response.data;
  },

  async create(payload: CourseUpsertInput): Promise<AdminCourse> {
    if (env.useMockApi) {
      await sleep(250);
      const created: AdminCourse = {
        id: `course-${Date.now()}`,
        title: payload.title,
        slug: payload.slug,
        description: payload.description,
        summary: payload.summary ?? null,
        thumbnail: payload.thumbnail ?? null,
        price: payload.price ?? 0,
        level: payload.level ?? "BEGINNER",
        status: "DRAFT",
        language: payload.language ?? "English",
        outcomes: payload.outcomes ?? [],
        requirements: payload.requirements ?? [],
        teacherId: payload.teacherId ?? "teacher-1",
        categoryId: payload.categoryId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        teacher: { id: payload.teacherId ?? "teacher-1", name: "Mock Teacher" },
        category: { id: payload.categoryId, name: "Curriculum", slug: "category" },
        _count: { enrollments: 0 },
      };
      mockAdminCourses.unshift(created);
      return created;
    }

    const response = await apiClient.post<AdminCourse>("/courses", payload);
    return response.data;
  },

  async update(id: string, payload: Partial<CourseUpsertInput>): Promise<AdminCourse> {
    if (env.useMockApi) {
      await sleep(250);
      const course = mockAdminCourses.find((c) => c.id === id);
      if (!course) throw { message: "Course not found", status: 404 };
      Object.assign(course, payload, { updatedAt: new Date().toISOString() });
      return { ...course };
    }

    const response = await apiClient.patch<AdminCourse>(`/courses/${id}`, payload);
    return response.data;
  },

  async updateStatus(id: string, status: CourseStatus): Promise<AdminCourse> {
    if (env.useMockApi) {
      await sleep(200);
      const course = mockAdminCourses.find((c) => c.id === id);
      if (!course) throw { message: "Course not found", status: 404 };
      course.status = status;
      return { ...course };
    }

    const response = await apiClient.patch<AdminCourse>(`/courses/${id}/status`, { status });
    return response.data;
  },

  async remove(id: string): Promise<{ message: string }> {
    if (env.useMockApi) {
      await sleep(200);
      const index = mockAdminCourses.findIndex((c) => c.id === id);
      if (index < 0) throw { message: "Course not found", status: 404 };
      mockAdminCourses.splice(index, 1);
      return { message: "Course deleted successfully" };
    }

    const response = await apiClient.delete<{ message: string }>(`/courses/${id}`);
    return response.data ?? { message: "Course deleted successfully" };
  },

  async getProgramLinks(courseId: string): Promise<CourseProgramLink[]> {
    if (env.useMockApi) {
      await sleep(150);
      return [];
    }
    const response = await apiClient.get<CourseProgramLink[]>(`/courses/${courseId}/programs`);
    return response.data ?? [];
  },

  async setProgramLinks(courseId: string, programIds: string[]): Promise<CourseProgramLink[]> {
    if (env.useMockApi) {
      await sleep(200);
      return [];
    }
    const response = await apiClient.post<CourseProgramLink[]>(`/courses/${courseId}/programs`, {
      programIds,
    });
    return response.data ?? [];
  },

  async getUsedQuestions(
    courseId: string,
    ignoreResourceId?: string
  ): Promise<{
    courseId: string;
    questionIds: string[];
    usage: Array<{
      questionId: string;
      source: "PRACTICE_EXAM" | "PAST_PAPER";
      resourceId: string;
      resourceTitle: string;
    }>;
  }> {
    if (env.useMockApi) {
      await sleep(100);
      return { courseId, questionIds: [], usage: [] };
    }
    const params = new URLSearchParams();
    if (ignoreResourceId) params.set("ignoreResourceId", ignoreResourceId);
    const qs = params.toString();
    const response = await apiClient.get<{
      courseId: string;
      questionIds: string[];
      usage: Array<{
        questionId: string;
        source: "PRACTICE_EXAM" | "PAST_PAPER";
        resourceId: string;
        resourceTitle: string;
      }>;
    }>(`/courses/${courseId}/used-questions${qs ? `?${qs}` : ""}`);
    return response.data ?? { courseId, questionIds: [], usage: [] };
  },

  async getLearnQuestionbank(courseId: string): Promise<CourseLearnQuestionbank> {
    if (env.useMockApi) {
      await sleep(100);
      return { courseId, programs: [] };
    }
    const response = await apiClient.get<CourseLearnQuestionbank>(
      `/courses/${courseId}/learn-questionbank`
    );
    return response.data ?? { courseId, programs: [] };
  },

  async getQuestionbankItems(courseId: string): Promise<{
    courseId: string;
    questionIds: string[];
    items: Array<{
      id: string;
      questionId: string;
      createdAt: string;
      question: {
        id: string;
        number: number;
        prompt: string;
        difficulty: string;
        paper: string;
        questionType: string;
        marks: number;
        subtopic: {
          id: string;
          title: string;
          topic: {
            id: string;
            title: string;
            number: number;
            program: {
              id: string;
              name: string;
              subject: { id: string; name: string } | null;
            };
          };
        };
      };
    }>;
  }> {
    if (env.useMockApi) {
      await sleep(100);
      return { courseId, questionIds: [], items: [] };
    }
    const response = await apiClient.get<{
      courseId: string;
      questionIds: string[];
      items: Array<{
        id: string;
        questionId: string;
        createdAt: string;
        question: {
          id: string;
          number: number;
          prompt: string;
          difficulty: string;
          paper: string;
          questionType: string;
          marks: number;
          subtopic: {
            id: string;
            title: string;
            topic: {
              id: string;
              title: string;
              number: number;
              program: {
                id: string;
                name: string;
                subject: { id: string; name: string } | null;
              };
            };
          };
        };
      }>;
    }>(`/courses/${courseId}/questionbank-items`);
    return response.data ?? { courseId, questionIds: [], items: [] };
  },

  async addQuestionbankItems(courseId: string, questionIds: string[]) {
    const response = await apiClient.post<{
      added: number;
      courseId: string;
      questionIds: string[];
    }>(`/courses/${courseId}/questionbank-items`, { questionIds });
    return response.data;
  },

  async removeQuestionbankItem(courseId: string, questionId: string) {
    const response = await apiClient.delete<{ removed: boolean; questionId: string }>(
      `/courses/${courseId}/questionbank-items/${encodeURIComponent(questionId)}`
    );
    return response.data;
  },
};
