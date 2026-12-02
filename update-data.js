// index.html 안의 내장 데이터를 ESPN 최신 데이터로 바꿔 넣는 도구
// 사용법: node update-data.js   (또는 "데이터업데이트.bat" 더블클릭)
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'index.html');

(async () => {
  let html = fs.readFileSync(FILE, 'utf8');
  const SNAP_RE = /(<script id="snapshot" type="application\/json">)([\s\S]*?)(<\/script>)/;
  if (!SNAP_RE.test(html)) throw new Error('index.html에서 내장 데이터 영역을 찾지 못했습니다');
  const m = html.match(/<script>\r?\n([\s\S]*?)<\/script>/);
  if (!m) throw new Error('index.html에서 앱 코드를 찾지 못했습니다');
  const main = m[1];

  // 화면(DOM) 없이 페이지 코드를 실행하기 위한 최소한의 대역
  const stub = () => ({ checked: true, value: '', innerHTML: '', textContent: '', disabled: false,
    addEventListener(){}, classList: { toggle(){} }, scrollIntoView(){} });
  const els = {};
  globalThis.window = globalThis;
  globalThis.addEventListener = () => {};
  globalThis.__UPDATER__ = true;
  globalThis.document = { querySelector: s => (els[s] ??= stub()), querySelectorAll: () => [], getElementById: () => null, addEventListener(){} };
  globalThis.localStorage = { getItem: () => null, setItem(){} };

  const old = (() => { try { const t = html.match(SNAP_RE)[2].trim(); return t ? JSON.parse(t) : null; } catch { return null; } })();

  const run = new Function('OLD', main + `
    return (async () => {
      if (OLD) hydrate(OLD);
      const prevUps = S.callups, prevOthers = S.otherSigns;
      console.log('G리그 전체 일정 받는 중...');
      await loadSchedules(true);
      console.log('이현중 경기 기록 받는 중...');
      await loadLeeLog();
      console.log('G리그 순위 받는 중...');
      try { await loadStandings(true); } catch (e) { console.log('  순위 실패, 이전 데이터 유지'); }
      console.log('NBA 콜업 선수 확인 중... (G리그 경기 기록 전체 확인, 1~2분 걸려요)');
      try { await loadCallups(true); } catch (e) { console.log('  콜업 목록 실패, 이전 데이터 유지'); S.callups = prevUps; S.otherSigns = prevOthers; }
      return { snap: snapshot(), games: S.games.length, log: S.log.filter(r => r.played).length, ups: (S.callups || []).length };
    })();`);
  const r = await run(old);

  const json = JSON.stringify(r.snap).replace(/</g, '\\u003c');
  html = html.replace(SNAP_RE, (_, a, __, c) => a + '\n' + json + '\n' + c);
  fs.writeFileSync(FILE, html, 'utf8');
  console.log(`\n완료! 전체 ${r.games}경기 · 이현중 출전 ${r.log}경기 · NBA 콜업 선수 ${r.ups}명`);
  console.log('index.html을 다시 열면 최신 데이터가 보입니다.');
})().catch(e => { console.error('\n실패: ' + e.message); process.exit(1); });
