"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "@/lib/cache";
import {
  getListingStatus,
  FEEDBACK_QUESTION_MAX_LENGTH,
  type ListingStatus,
} from "@/lib/feedback-requests";

export async function updateFeedbackQuestion(
  productId: string,
  question: string,
): Promise<{ error?: string; question?: string | null; listing?: ListingStatus }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "로그인이 필요합니다." };

  const value = question.trim() || null;
  if (value && value.length > FEEDBACK_QUESTION_MAX_LENGTH) {
    return { error: `질문은 ${FEEDBACK_QUESTION_MAX_LENGTH}자까지 입력할 수 있어요.` };
  }

  const { data, error } = await supabase
    .from("products")
    .update({ feedback_question: value })
    .eq("id", productId)
    .eq("maker_id", user.id)
    .eq("source", "launch")
    .select("id");

  if (error) {
    console.error("Failed to update feedback question:", error);
    return { error: "질문을 저장하지 못했습니다. 다시 시도해주세요." };
  }
  if (!data?.length) return { error: "이 제품의 질문을 수정할 수 없습니다." };

  revalidatePath(`/products/${productId}`);
  if (!value) return { question: value };

  try {
    return { question: value, listing: await getListingStatus(supabase, user.id, productId) };
  } catch (e) {
    // 질문은 이미 저장됐으므로 안내 조회 실패를 저장 실패로 알리지 않는다.
    console.error("Failed to load listing status:", e);
    return { question: value };
  }
}
