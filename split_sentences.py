import re


def split_into_sentences(text: str) -> list[str]:
    """한국어 문단을 의미 단위 문장으로 분리합니다.
    문장 종결 부호(. ! ?)를 기준으로 분리합니다."""
    sentences = re.split(r'(?<=[.!?])\s*', text.strip())
    return [s.strip() for s in sentences if s.strip()]


text = (
    "중요한 프로젝트를 망친 김 대리는 밤잠을 설쳤습니다. "
    "다음 날 상사에게 불려간 그는 어설픈 변명 대신 묵묵히 밤을 새워 정리한 사과문과 보완책을 내밀었습니다. "
    "떨리는 목소리로 자신의 부족함을 인정하며 팀을 향한 진심 어린 애정을 고백했습니다. "
    "차갑던 상사의 눈빛은 그의 정직한 고백에 조금씩 누그러졌습니다. "
    "말보다 뜨거운 진정성이 닫혔던 소통의 문을 활짝 열어준 것입니다. "
    "마음을 다해 진실을 드러내다 이정표명 이정표명"
)

sentences = split_into_sentences(text)

print("=" * 60)
print("  한국어 문단 → 의미 단위 문장 분리 결과")
print("=" * 60)
print(f"\n[원문]\n{text}\n")
print("-" * 60)
print(f"총 {len(sentences)}개 문장으로 분리:\n")
for i, sentence in enumerate(sentences, 1):
    print(f"  [{i}] {sentence}")
    print(f"      (길이: {len(sentence)}자)\n")
print("=" * 60)
