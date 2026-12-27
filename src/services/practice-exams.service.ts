import { apiClient } from "./api-client";
import type {
  AdminPracticeExamList,
  CreatePracticeExamTemplateInput,
  GradeWrittenPracticeInput,
  PracticeExamAttemptPayload,
  PracticeExamHistoryItem,
  PracticeExamProgramList,
  PracticeExamTemplate,
  PracticeExamTemplateDetail,
  RenamePracticeExamGroupInput,
  SavePracticeExamAnswerFilesResult,
  SavePracticeExamAnswerResult,
  StartPracticeExamInput,
  UpdatePracticeExamTemplateInput,
  WrittenPracticeSubmission,
} from "@/types/practice-exam.types";

export const practiceExamsService = {
  async listTemplates(
    programSlug: string,
    courseId?: string
  ): Promise<PracticeExamProgramList> {
    const params = courseId ? `?courseId=${encodeURIComponent(courseId)}` : "";
    const response = await apiClient.get<PracticeExamProgramList>(
      `/practice-exams/programs/${encodeURIComponent(programSlug)}${params}`
    );
    return response.data;
  },

  async getTemplate(
    programSlug: string,
    templateSlug: string
  ): Promise<PracticeExamTemplateDetail> {
    const response = await apiClient.get<PracticeExamTemplateDetail>(
      `/practice-exams/programs/${encodeURIComponent(programSlug)}/templates/${encodeURIComponent(templateSlug)}`
    );
    return response.data;
  },

  /** Omit `programSlug` to list attempts across every subject. */
  async listHistory(programSlug?: string, limit = 20): Promise<PracticeExamHistoryItem[]> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (programSlug) params.set("programSlug", programSlug);
    const response = await apiClient.get<PracticeExamHistoryItem[]>(
      `/practice-exams/history?${params.toString()}`
    );
    return response.data ?? [];
  },

  async teacherList(programId: string): Promise<AdminPracticeExamList> {
    const response = await apiClient.get<AdminPracticeExamList>(
      `/practice-exams/teacher?programId=${encodeURIComponent(programId)}`
    );
    return response.data;
  },

  async startAttempt(payload: StartPracticeExamInput): Promise<PracticeExamAttemptPayload> {
    const response = await apiClient.post<PracticeExamAttemptPayload>(
      "/practice-exams/attempts",
      payload
    );
    return response.data;
  },

  async getAttempt(attemptId: string): Promise<PracticeExamAttemptPayload> {
    const response = await apiClient.get<PracticeExamAttemptPayload>(
      `/practice-exams/attempts/${encodeURIComponent(attemptId)}`
    );
    return response.data;
  },

  async saveAnswer(
    attemptId: string,
    questionId: string,
    answer: string
  ): Promise<SavePracticeExamAnswerResult> {
    const response = await apiClient.patch<SavePracticeExamAnswerResult>(
      `/practice-exams/attempts/${encodeURIComponent(attemptId)}/answers`,
      { questionId, answer }
    );
    return response.data;
  },

  async saveAnswerFiles(
    attemptId: string,
    fileUrls: string[]
  ): Promise<SavePracticeExamAnswerFilesResult> {
    const response = await apiClient.patch<SavePracticeExamAnswerFilesResult>(
      `/practice-exams/attempts/${encodeURIComponent(attemptId)}/answer-files`,
      { fileUrls }
    );
    return response.data;
  },

  async submitAttempt(attemptId: string): Promise<PracticeExamAttemptPayload> {
    const response = await apiClient.post<PracticeExamAttemptPayload>(
      `/practice-exams/attempts/${encodeURIComponent(attemptId)}/submit`
    );
    return response.data;
  },

  async adminList(programId: string, courseId?: string): Promise<AdminPracticeExamList> {
    const params = new URLSearchParams({ programId });
    if (courseId) params.set("courseId", courseId);
    const response = await apiClient.get<AdminPracticeExamList>(
      `/practice-exams/admin?${params.toString()}`
    );
    return response.data;
  },
  async createTemplate(
    payload: CreatePracticeExamTemplateInput
  ): Promise<PracticeExamTemplate> {
    const response = await apiClient.post<PracticeExamTemplate>(
      "/practice-exams/admin/templates",
      payload
    );
    return response.data;
  },
  async updateTemplate(
    id: string,
    payload: UpdatePracticeExamTemplateInput
  ): Promise<PracticeExamTemplate> {
    const response = await apiClient.patch<PracticeExamTemplate>(
      `/practice-exams/admin/templates/${id}`,
      payload
    );
    return response.data;
  },
  async deleteTemplate(id: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(
      `/practice-exams/admin/templates/${id}`
    );
    return response.data;
  },
  async renameGroup(
    payload: RenamePracticeExamGroupInput
  ): Promise<{ updatedCount: number }> {
    const response = await apiClient.patch<{ updatedCount: number }>(
      "/practice-exams/admin/groups/rename",
      payload
    );
    return response.data;
  },

  async attachToCourse(payload: {
    courseId: string;
    programId: string;
    templateIds: string[];
  }): Promise<{ added: number; templates: PracticeExamTemplate[] }> {
    const response = await apiClient.post<{ added: number; templates: PracticeExamTemplate[] }>(
      "/practice-exams/admin/attach-to-course",
      payload
    );
    return response.data;
  },

  async listWrittenSubmissions(params: {
    programId?: string;
    templateId?: string;
    status?: "PENDING" | "GRADED" | "ALL";
    mode?: "WRITTEN" | "MCQ" | "ALL";
  }): Promise<WrittenPracticeSubmission[]> {
    const search = new URLSearchParams();
    if (params.programId) search.set("programId", params.programId);
    if (params.templateId) search.set("templateId", params.templateId);
    if (params.status) search.set("status", params.status);
    if (params.mode) search.set("mode", params.mode);
    const response = await apiClient.get<WrittenPracticeSubmission[]>(
      `/practice-exams/admin/written-submissions?${search.toString()}`
    );
    return response.data ?? [];
  },

  async getWrittenAttempt(attemptId: string): Promise<PracticeExamAttemptPayload> {
    const response = await apiClient.get<PracticeExamAttemptPayload>(
      `/practice-exams/admin/written-attempts/${encodeURIComponent(attemptId)}`
    );
    return response.data;
  },

  async gradeWrittenAttempt(
    attemptId: string,
    payload: GradeWrittenPracticeInput
  ): Promise<WrittenPracticeSubmission> {
    const response = await apiClient.patch<WrittenPracticeSubmission>(
      `/practice-exams/admin/written-attempts/${encodeURIComponent(attemptId)}/grade`,
      payload
    );
    return response.data;
  },

  async attachWrittenAnswerFiles(
    attemptId: string,
    fileUrls: string[]
  ): Promise<WrittenPracticeSubmission> {
    const response = await apiClient.patch<WrittenPracticeSubmission>(
      `/practice-exams/admin/written-attempts/${encodeURIComponent(attemptId)}/answer-files`,
      { fileUrls }
    );
    return response.data;
  },

  async convertScriptPages(url: string): Promise<{ pages: string[] }> {
    const response = await apiClient.post<{ pages: string[] }>(
      "/practice-exams/admin/written-attempts/convert-script-pages",
      { url }
    );
    return response.data;
  },

  async saveMarkedScript(
    attemptId: string,
    payload: {
      pages: string[];
      grade?: number;
      feedback?: string;
      publish?: boolean;
    }
  ): Promise<{ success: boolean; markedFileUrl: string; attempt: WrittenPracticeSubmission }> {
    const response = await apiClient.post<{
      success: boolean;
      markedFileUrl: string;
      attempt: WrittenPracticeSubmission;
    }>(
      `/practice-exams/admin/written-attempts/${encodeURIComponent(attemptId)}/save-marked-script`,
      payload
    );
    return response.data;
  },
};
