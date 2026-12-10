// 모든 데이터 파일을 읽은 뒤 카드 목록 만들기 (중복 단어는 처음 것만)
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const CARDS = [];
{
  const seen = new Set();
  for (const a of CARDS_RAW) {
    if (seen.has(a[0])) continue;
    seen.add(a[0]);
    CARDS.push({ id: a[0], w: a[0], r: a[1], m: a[2], e: a[3], cat: a[4], s: a[5], t: a[6], lv: a[7] || 'N5', kana: !/[\u4e00-\u9fff々]/.test(a[0]) });
  }
}
