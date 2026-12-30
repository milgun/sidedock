const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://sidedock.io";

// 화면에 보이는 문구와 JSON-LD가 같아야 하므로 한 곳에서 관리한다.
const FAQS = [
  {
    question: "Sidedock은 어떤 서비스인가요?",
    answer:
      "한국의 1인 개발자와 스타트업이 AI 툴·SaaS·사이드 프로젝트를 런칭하고, 평가받고, 홍보할 수 있는 프로덕트 발견 플랫폼입니다.",
  },
  {
    question: "제품 등록 비용은 얼마인가요?",
    answer:
      "무료입니다. 제품 등록부터 Dev Log 작성, 댓글까지 모든 기능을 비용 없이 이용할 수 있습니다.",
  },
  {
    question: "제품 등록은 어떻게 진행되나요?",
    answer:
      "로그인 후 제품 정보를 제출하면 운영팀이 보통 1~3일 이내에 검토하고, 승인되면 공개됩니다. 반려되면 사유를 알림으로 알려드리며, 내용을 수정해 다시 제출할 수 있습니다.",
  },
  {
    question: "어떤 제품을 등록할 수 있나요?",
    answer:
      "AI 툴, SaaS, 웹 서비스, 모바일 앱, 개발자 도구, 오픈소스 프로젝트 등 실제로 사용할 수 있는 제품이면 됩니다. 초기 단계의 사이드 프로젝트도 괜찮지만, 아이디어만 있거나 실제 기능 없이 랜딩 페이지만 있는 제품은 등록할 수 없습니다.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${APP_URL}/about#faq`,
  inLanguage: "ko-KR",
  mainEntity: FAQS.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

export default function AboutFaq() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-navy-800 dark:border-navy-800">
        {FAQS.map(({ question, answer }) => (
          <details key={question} className="py-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200">
              {question}
            </summary>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{answer}</p>
          </details>
        ))}
      </div>
    </>
  );
}
